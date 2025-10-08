import type { Express } from "express";
import { createServer, type Server } from "http";
import Stripe from "stripe";
import { Pool } from "pg";
import { storage } from "./storage";
import { supabase } from "./supabase";
import { 
  insertBallotSchema, insertBallotVoteSchema, insertTreasuryTransactionSchema,
  insertMissionSchema, insertMissionBookingSchema, insertMissionSubmissionSchema,
  insertForumThreadSchema, insertForumPostSchema, insertNotificationSchema,
  type Profile
} from "@shared/schema";
import { z } from "zod";
import { hashPassword, verifyPassword, generateToken, requireAuth, type AuthRequest } from "./auth";

// Create pool for raw SQL queries
const databaseUrl = process.env.DATABASE_URL?.includes('[YOUR-PASSWORD]')
  ? `postgresql://${process.env.PGUSER}:${process.env.PGPASSWORD}@${process.env.PGHOST}:${process.env.PGPORT}/${process.env.PGDATABASE}`
  : process.env.DATABASE_URL;

// Configure Pool - conditionally enable SSL based on connection string
const poolConfig: any = { connectionString: databaseUrl };

// Enable SSL if sslmode=require OR if it's a Supabase database (supabase.com)
if (databaseUrl?.includes('sslmode=require') || databaseUrl?.includes('supabase.com')) {
  poolConfig.ssl = { rejectUnauthorized: false };
}

const pool = new Pool(poolConfig);

// Initialize Stripe if secret key present. In development we prefer to warn
// and continue so missing secrets don't crash the dev server.
let stripe: Stripe | null = null;
if (!process.env.STRIPE_SECRET_KEY) {
  // eslint-disable-next-line no-console
  console.warn('Missing required Stripe secret: STRIPE_SECRET_KEY - Stripe routes will be disabled.');
} else {
  stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: "2025-08-27.basil",
  });
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth routes
  app.post("/api/auth/signup", async (req, res) => {
    try {
      const { email, referralCode, displayName } = req.body;
      
      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }
      
      const user = await storage.createUser({ email });
      
      // Create profile with displayName or derive from email
      const profileDisplayName = displayName || email.split('@')[0];
      await storage.createProfile({ 
        userId: user.id,
        displayName: profileDisplayName,
        points: 0,
        level: 1,
        role: 'user'
      });
      
      // Award onboarding points (creates points_ledger entry)
      await storage.addPoints(user.id, 50, 'onboarding', 'Welcome! You earned your first points.');
      
      // Process referral if code provided
      if (referralCode) {
        try {
          await storage.processReferral(referralCode, user.id);
        } catch (error) {
          console.error('Referral processing error:', error);
        }
      }
      
      const token = generateToken(user.id, user.email);
      
      res.json({ 
        user: { id: user.id, email: user.email },
        token 
      });
    } catch (error: any) {
      console.error('Signup error:', error);
      res.status(400).json({ error: error.message || error.toString() });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }
      
      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(401).json({ error: "User not found" });
      }
      
      const token = generateToken(user.id, user.email);
      
      res.json({ 
        user: { id: user.id, email: user.email },
        token 
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/auth/me", requireAuth, async (req: AuthRequest, res) => {
    res.json(req.user);
  });

  // Profile routes
  app.patch("/api/profile", requireAuth, async (req: AuthRequest, res) => {
    try {
      // Only allow updating specific safe fields - NO role changes!
      const allowedFields: Partial<Profile> = {};
      
      if (req.body.displayName !== undefined) {
        allowedFields.displayName = req.body.displayName;
      }
      
      if (req.body.avatarUrl !== undefined) {
        allowedFields.avatarUrl = req.body.avatarUrl;
      }
      
      const updated = await storage.updateProfile(req.user!.id, allowedFields);
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/profile", requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await storage.getProfile(req.user!.id);
      if (!profile) {
        return res.status(404).json({ error: "Profile not found" });
      }
      
      // Generate referral code on-the-fly since it doesn't exist in DB
      // Use first 8 characters of user_id as referral code
      const referralCode = (profile as any).userId?.substring(0, 8) || profile.id.substring(0, 8);
      
      // Add role field based on is_employee flag (since role column doesn't exist)
      const role = profile.role || 'user';
      
      res.json({ ...profile, referralCode, role });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/profile/points", requireAuth, async (req: AuthRequest, res) => {
    try {
      const { points, action, description } = req.body;
      await storage.addPoints(req.user!.id, points, action, description);
      
      // Create audit log
      await storage.createAuditLog({
        userId: req.user!.id,
        action: "points_earned",
        resource: "points",
        details: { points, action, description }
      });
      
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Storage routes - Signed upload URLs
  const storageUploadSchema = z.object({
    filename: z.string().min(1).max(255),
  });
  
  const videoUploadSchema = z.object({
    filename: z.string().min(1).max(255),
    videoId: z.string().min(1).max(255),
  });
  
  const signedUrlSchema = z.object({
    bucket: z.enum(['avatars', 'training-videos']),
    path: z.string().min(1).max(500),
    expiresIn: z.number().min(60).max(3600).default(3600),
  });
  
  app.post("/api/storage/avatar/upload-url", requireAuth, async (req: AuthRequest, res) => {
    try {
      const validated = storageUploadSchema.parse(req.body);
      const userId = req.user!.id;
      const extension = validated.filename.split('.').pop()?.toLowerCase() || 'jpg';
      
      // Validate image extension
      if (!['jpg', 'jpeg', 'png', 'webp'].includes(extension)) {
        return res.status(400).json({ error: 'Invalid file type. Only JPG, PNG, and WebP are allowed.' });
      }
      
      const path = `${userId}.${extension}`;
      
      const { data, error } = await supabase.storage
        .from('avatars')
        .createSignedUploadUrl(path);
      
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      
      res.json({ signedUrl: data.signedUrl, path: data.path, token: data.token });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'Invalid request data', details: error.errors });
      }
      res.status(500).json({ error: error.message });
    }
  });
  
  app.post("/api/storage/video/upload-url", requireAuth, async (req: AuthRequest, res) => {
    try {
      // Only admin can upload videos
      const profile = await storage.getProfile(req.user!.id);
      if (profile?.role !== 'admin') {
        return res.status(403).json({ error: 'Admin access required' });
      }
      
      const validated = videoUploadSchema.parse(req.body);
      const extension = validated.filename.split('.').pop()?.toLowerCase() || 'mp4';
      
      // Validate video extension
      if (!['mp4', 'webm'].includes(extension)) {
        return res.status(400).json({ error: 'Invalid file type. Only MP4 and WebM are allowed.' });
      }
      
      const path = `${validated.videoId}.${extension}`;
      
      const { data, error } = await supabase.storage
        .from('training-videos')
        .createSignedUploadUrl(path);
      
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      
      res.json({ signedUrl: data.signedUrl, path: data.path, token: data.token });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'Invalid request data', details: error.errors });
      }
      res.status(500).json({ error: error.message });
    }
  });
  
  app.post("/api/storage/signed-url", requireAuth, async (req: AuthRequest, res) => {
    try {
      const validated = signedUrlSchema.parse(req.body);
      
      // Additional authorization for training-videos bucket
      if (validated.bucket === 'training-videos') {
        const profile = await storage.getProfile(req.user!.id);
        // Only allow access to training videos if user has active subscription or is admin
        if (!profile?.subscriptionActive && profile?.role !== 'admin') {
          return res.status(403).json({ error: 'Active subscription or admin role required to access training videos' });
        }
      }
      
      const { data, error } = await supabase.storage
        .from(validated.bucket)
        .createSignedUrl(validated.path, validated.expiresIn);
      
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      
      res.json({ signedUrl: data.signedUrl });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'Invalid request data', details: error.errors });
      }
      res.status(500).json({ error: error.message });
    }
  });

  // Voting routes
  app.get("/api/ballots", async (req, res) => {
    try {
      const status = req.query.status as string;
      const ballots = await storage.getBallots(status);
      
      // Add vote stats to each ballot
      const ballotsWithStats = await Promise.all(
        ballots.map(async (ballot) => {
          const stats = await storage.getBallotStats(ballot.id);
          return { ...ballot, stats };
        })
      );
      
      res.json(ballotsWithStats);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/ballots", requireAuth, async (req: AuthRequest, res) => {
    try {
      // Check if user has required level (level 6+ can propose)
      const profile = await storage.getProfile(req.user!.id);
      if (!profile || (profile.level ?? 0) < 6) {
        return res.status(403).json({ error: "Level 6 required to create proposals" });
      }
      
      // Always set status to "pending" - ignore client input
      const ballotData = insertBallotSchema.parse({
        ...req.body,
        proposedBy: req.user!.id,
        status: "pending"
      });
      
      const ballot = await storage.createBallot(ballotData);
      
      await storage.createAuditLog({
        userId: req.user!.id,
        action: "ballot_created",
        resource: "ballot",
        resourceId: ballot.id,
        details: { title: ballot.title }
      });
      
      res.json(ballot);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.patch("/api/ballots/:id/approve", requireAuth, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const profile = await storage.getProfile(req.user!.id);
      
      // Check if user is admin
      if (profile?.role !== 'admin') {
        return res.status(403).json({ error: "Admin privileges required" });
      }
      
      await storage.updateBallot(id, { status: "active" });
      
      await storage.createAuditLog({
        userId: req.user!.id,
        action: "ballot_approved",
        resource: "ballot",
        resourceId: id,
        details: {}
      });
      
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.patch("/api/ballots/:id/reject", requireAuth, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const profile = await storage.getProfile(req.user!.id);
      
      // Check if user is admin
      if (profile?.role !== 'admin') {
        return res.status(403).json({ error: "Admin privileges required" });
      }
      
      await storage.updateBallot(id, { status: "cancelled" });
      
      await storage.createAuditLog({
        userId: req.user!.id,
        action: "ballot_rejected",
        resource: "ballot",
        resourceId: id,
        details: {}
      });
      
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.post("/api/ballots/:id/vote", requireAuth, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const { option, isSecret = false } = req.body;
      
      // Check voting gate: level >= 5 && subscription_active
      const profile = await storage.getProfile(req.user!.id);
      const userLevel = profile?.level || 1;
      const hasSubscription = profile?.subscriptionActive || false;
      
      if (userLevel < 5) {
        return res.status(403).json({ error: "Level 5 required to vote" });
      }
      
      if (!hasSubscription) {
        return res.status(403).json({ error: "Active subscription required to vote" });
      }
      
      // Check if user already voted
      const hasVoted = await storage.hasUserVoted(id, req.user!.id);
      if (hasVoted) {
        return res.status(400).json({ error: "User has already voted on this ballot" });
      }
      
      // Check secret vote limit (20% cap)
      if (isSecret) {
        const stats = await storage.getBallotStats(id);
        const ballot = await storage.getBallot(id);
        
        const newSecretVotes = stats.secretVotes + 1;
        const newTotalVotes = stats.totalVotes + 1;
        const secretLimit = ballot?.secretCapPct || 20;
        
        // If limit is 0, no secret votes allowed
        if (secretLimit === 0) {
          return res.status(400).json({ 
            error: `Secret votes are not allowed for this ballot.` 
          });
        }
        
        // Calculate max allowed secret votes (at least 1 if limit > 0, otherwise use percentage)
        const maxAllowedSecretVotes = Math.max(1, Math.floor((secretLimit / 100) * newTotalVotes));
        
        if (newSecretVotes > maxAllowedSecretVotes) {
          return res.status(400).json({ 
            error: `Secret vote limit (${secretLimit}%) would be exceeded. Currently ${stats.secretVotes}/${stats.totalVotes} secret votes. Maximum allowed: ${maxAllowedSecretVotes}` 
          });
        }
      }
      
      const voteData = insertBallotVoteSchema.parse({
        ballotId: id,
        voterId: req.user!.id,
        choice: option,
        visibility: isSecret ? 'secret' : 'public'
      });
      
      await storage.vote(voteData);
      
      await storage.createAuditLog({
        userId: req.user!.id,
        action: "vote_cast",
        resource: "ballot",
        resourceId: id,
        details: { option, isSecret }
      });
      
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.get("/api/ballots/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const ballot = await storage.getBallot(id);
      if (!ballot) {
        return res.status(404).json({ error: "Ballot not found" });
      }
      
      const votes = await storage.getBallotVotes(id);
      const stats = await storage.getBallotStats(id);
      
      res.json({ ...ballot, votes, stats });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/ballots/:id/close", requireAuth, async (req: AuthRequest, res) => {
    try {
      const { id } = req.params;
      const ballot = await storage.getBallot(id);
      
      if (!ballot) {
        return res.status(404).json({ error: "Ballot not found" });
      }
      
      // Only the proposer can close the ballot
      if (ballot.proposedBy !== req.user!.id) {
        return res.status(403).json({ error: "Only the ballot proposer can close it" });
      }
      
      const stats = await storage.getBallotStats(id);
      
      // Enforce quorum requirement
      if (!stats.quorumMet) {
        return res.status(400).json({ 
          error: `Quorum not met. Required: ${ballot.quorumRequired}%, Current: ${Math.round(stats.participationPercentage)}% (${stats.totalVotes}/${stats.eligibleVoters} eligible voters)` 
        });
      }
      
      await storage.updateBallot(id, { status: "completed" });
      
      await storage.createAuditLog({
        userId: req.user!.id,
        action: "ballot_closed",
        resource: "ballot",
        resourceId: id,
        details: { quorumMet: stats.quorumMet, totalVotes: stats.totalVotes }
      });
      
      res.json({ success: true, stats });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // Treasury routes
  app.get("/api/treasury", async (req, res) => {
    try {
      const transactions = await storage.getTreasuryTransactions(50);
      const balance = await storage.getTreasuryBalance();
      const monthlyContributions = await storage.getMonthlyContributions();
      
      res.json({ transactions, balance, monthlyContributions });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/treasury/transactions", requireAuth, async (req: AuthRequest, res) => {
    try {
      const transactionData = insertTreasuryTransactionSchema.parse({
        ...req.body,
        createdBy: req.user!.id
      });
      
      const transaction = await storage.createTreasuryTransaction(transactionData);
      
      await storage.createAuditLog({
        userId: req.user!.id,
        action: "treasury_transaction",
        resource: "treasury",
        resourceId: transaction.id,
        details: { kind: transaction.kind, amountCents: transaction.amountCents, bucket: transaction.bucket }
      });
      
      res.json(transaction);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // Stripe subscription routes
  app.post('/api/create-subscription', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!stripe) {
        return res.status(503).json({ error: 'Stripe is not configured on this server instance' });
      }
      let user = await storage.getUser(req.user!.id);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Create Stripe customer
      const customer = await stripe.customers.create({
        email: user.email,
      });

      // Create subscription
      const subscription = await stripe.subscriptions.create({
        customer: customer.id,
        items: [{
          price: process.env.STRIPE_PRICE_ID || "price_test", // User needs to set this
        }],
        payment_behavior: 'default_incomplete',
        expand: ['latest_invoice.payment_intent'],
      });

      // Update user with subscription ID
      await storage.updateProfile(user.id, {
        subscriptionActive: true,
        subscriptionPlan: 1 // Default plan
      });

      const invoice = typeof subscription.latest_invoice === 'string'
        ? await stripe.invoices.retrieve(subscription.latest_invoice)
        : subscription.latest_invoice;

      const paymentIntent = (invoice as any)?.payment_intent;
      const clientSecret = typeof paymentIntent === 'string'
        ? (await stripe.paymentIntents.retrieve(paymentIntent)).client_secret
        : paymentIntent?.client_secret;

      res.json({
        subscriptionId: subscription.id,
        clientSecret,
      });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // Points and leaderboard
  app.get("/api/leaderboard", async (req, res) => {
    try {
      const leaderboard = await storage.getLeaderboard(10);
      res.json(leaderboard);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/points/history", requireAuth, async (req: AuthRequest, res) => {
    try {
      const history = await storage.getPointsHistory(req.user!.id, 20);
      res.json(history);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Referral routes
  app.post("/api/referrals/process", requireAuth, async (req: AuthRequest, res) => {
    try {
      const { referralCode } = req.body;
      
      if (!referralCode) {
        return res.status(400).json({ error: "Referral code required" });
      }
      
      await storage.processReferral(referralCode, req.user!.id);
      
      await storage.createAuditLog({
        userId: req.user!.id,
        action: "referral_processed",
        resource: "referral",
        details: { referralCode }
      });
      
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.get("/api/referrals", requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await storage.getProfile(req.user!.id);
      
      if (profile?.role !== 'admin') {
        return res.status(403).json({ error: "Admin privileges required" });
      }
      
      const referrals = await storage.getReferrals(50);
      res.json(referrals);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Schema introspection endpoint (temporary for testing)
  app.get("/api/_introspect/profiles", async (req, res) => {
    try {
      // Query actual column names from information_schema
      const columnsResult = await pool.query(`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns 
        WHERE table_schema='public' AND table_name='profiles'
        ORDER BY ordinal_position
      `);
      
      // Try to get a sample profile
      let sampleProfile = null;
      try {
        const profileResult = await pool.query(`SELECT * FROM profiles LIMIT 1`);
        sampleProfile = profileResult.rows[0] || null;
      } catch (e: any) {
        sampleProfile = { error: e.message };
      }
      
      res.json({ 
        success: true, 
        columns: columnsResult.rows,
        sampleProfile
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message, stack: error.stack });
    }
  });

  // Debug endpoint for database URL (masked)
  app.get("/api/_debug/dburl", async (req, res) => {
    try {
      const maskedUrl = databaseUrl ? 
        databaseUrl.replace(/\/\/[^@]+@/, '//***:***@').substring(0, 100) : 
        'NOT SET';
      const sslConfig = (databaseUrl?.includes('sslmode=require') || databaseUrl?.includes(':6543') || databaseUrl?.includes('supabase.co'));
      res.json({ 
        success: true, 
        maskedUrl,
        hasSSL: sslConfig,
        port6543: databaseUrl?.includes(':6543'),
        supabase: databaseUrl?.includes('supabase.co'),
        sslmode: databaseUrl?.includes('sslmode=require')
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Debug endpoint to list database functions
  app.get("/api/_debug/functions", async (req, res) => {
    try {
      const functionsResult = await pool.query(`
        SELECT 
          n.nspname as schema,
          p.proname as function_name,
          pg_get_function_identity_arguments(p.oid) as arguments,
          pg_get_function_result(p.oid) as return_type
        FROM pg_proc p
        LEFT JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE n.nspname IN ('public')
        AND (p.proname LIKE '%referral%' OR p.proname LIKE '%hide%' OR p.proname LIKE '%unhide%')
        ORDER BY schema, function_name
      `);
      
      res.json({ 
        success: true, 
        functions: functionsResult.rows
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message, stack: error.stack });
    }
  });

  // Debug endpoint to list tables
  app.get("/api/_debug/tables", async (req, res) => {
    try {
      const tablesResult = await pool.query(`
        SELECT 
          schemaname,
          tablename
        FROM pg_tables
        WHERE schemaname = 'public'
        AND (
          tablename LIKE '%referral%' 
          OR tablename LIKE '%moderation%' 
          OR tablename LIKE '%hidden%'
          OR tablename LIKE '%points_ledger%'
        )
        ORDER BY tablename
      `);
      
      res.json({ 
        success: true, 
        tables: tablesResult.rows
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message, stack: error.stack });
    }
  });

  // Debug endpoint to get users table schema
  app.get("/api/_debug/users-schema", async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_name = 'users'
        AND table_schema = 'public'
        ORDER BY ordinal_position
      `);
      
      res.json({ 
        success: true, 
        columns: result.rows
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message, stack: error.stack });
    }
  });

  // Debug endpoint to get profiles table schema
  app.get("/api/_debug/profiles-schema", async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_name = 'profiles'
        AND table_schema = 'public'
        ORDER BY ordinal_position
      `);
      
      res.json({ 
        success: true, 
        columns: result.rows
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message, stack: error.stack });
    }
  });

  // Moderation routes
  app.post("/api/moderation/report", requireAuth, async (req: AuthRequest, res) => {
    try {
      const { targetType, targetId, reason, details } = req.body;
      
      // Rate limiting: max 5 reports per hour
      const recentReports = await storage.getReportCountForUser(req.user!.id, 1);
      if (recentReports >= 5) {
        return res.status(429).json({ error: "Rate limit exceeded" });
      }
      
      const report = await storage.createModerationReport({
        reporterId: req.user!.id,
        targetType,
        targetId,
        reason,
        details,
        status: 'open',
        contentHidden: false
      });
      
      // TODO: Re-enable when audit_logs table exists
      // await storage.createAuditLog({
      //   userId: req.user!.id,
      //   action: "content_reported",
      //   resource: targetType,
      //   resourceId: targetId,
      //   details: { reason, reportId: report.id }
      // });
      
      res.json(report);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.get("/api/moderation/reports", requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await storage.getProfile(req.user!.id);
      const userRole = (profile as any)?.role || 'user';
      
      if (!['moderator', 'admin'].includes(userRole)) {
        return res.status(403).json({ error: "Moderator privileges required" });
      }
      
      const status = req.query.status as string;
      const reports = await storage.getModerationReports(status);
      res.json(reports);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/moderation/hide", requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await storage.getProfile(req.user!.id);
      const userRole = (profile as any)?.role || 'user';
      
      if (!['moderator', 'admin'].includes(userRole)) {
        return res.status(403).json({ error: "Moderator privileges required" });
      }
      
      const { contentType, contentId, reportId } = req.body;
      await storage.hideContent(contentType, contentId, reportId, req.user!.id);
      
      await storage.createAuditLog({
        userId: req.user!.id,
        action: "content_hidden",
        resource: contentType,
        resourceId: contentId,
        details: { reportId }
      });
      
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.post("/api/moderation/unhide", requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await storage.getProfile(req.user!.id);
      const userRole = (profile as any)?.role || 'user';
      
      if (!['moderator', 'admin'].includes(userRole)) {
        return res.status(403).json({ error: "Moderator privileges required" });
      }
      
      const { contentType, contentId } = req.body;
      await storage.unhideContent(contentType, contentId);
      
      await storage.createAuditLog({
        userId: req.user!.id,
        action: "content_unhidden",
        resource: contentType,
        resourceId: contentId,
        details: {}
      });
      
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.post("/api/moderation/dismiss", requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await storage.getProfile(req.user!.id);
      const userRole = (profile as any)?.role || 'user';
      
      if (!['moderator', 'admin'].includes(userRole)) {
        return res.status(403).json({ error: "Moderator privileges required" });
      }
      
      const { reportId } = req.body;
      await storage.updateModerationReport(reportId, {
        status: 'dismissed',
        resolvedBy: req.user!.id,
        resolvedAt: new Date()
      });
      
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // Employee KPI routes
  app.get("/api/kpi", requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await storage.getProfile(req.user!.id);
      const userRole = profile?.role || 'user';
      
      const { from, to } = req.query;
      
      if (!from || !to) {
        return res.status(400).json({ error: "from and to parameters required (YYYY-MM-DD format)" });
      }
      
      const kpis = await storage.getEmployeeKpis(from as string, to as string);
      
      // Calculate bonus for each employee
      const kpisWithBonus = kpis.map((kpi: any) => {
        const base = 100;
        const invites = parseInt(kpi.calculated_invites || kpi.invites_count || 0);
        const moderation = parseInt(kpi.calculated_moderation || kpi.moderation_actions || 0);
        const contentPosts = parseInt(kpi.content_posts || 0);
        const nps = parseFloat(kpi.nps || 0);
        
        const bonus = base + (invites * 0.2) + (moderation * 0.1) + (nps * 0.5);
        
        return {
          ...kpi,
          invites_count: invites,
          moderation_actions: moderation,
          content_posts: contentPosts,
          nps: nps,
          bonus_eur: parseFloat(kpi.bonus_eur || bonus.toFixed(2)),
          calculated_bonus: bonus.toFixed(2),
          isReadOnly: userRole !== 'admin'
        };
      });
      
      res.json(kpisWithBonus);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.post("/api/kpi/upsert", requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await storage.getProfile(req.user!.id);
      const userRole = profile?.role || 'user';
      
      if (userRole !== 'admin') {
        return res.status(403).json({ error: "Admin privileges required" });
      }
      
      const { employeeUserId, periodStart, periodEnd, nps, invitesCount, moderationActions, contentPosts } = req.body;
      
      if (!employeeUserId || !periodStart || !periodEnd) {
        return res.status(400).json({ error: "employeeUserId, periodStart, and periodEnd are required" });
      }
      
      // Calculate bonus
      const base = 100;
      const invites = parseInt(invitesCount || 0);
      const moderation = parseInt(moderationActions || 0);
      const posts = parseInt(contentPosts || 0);
      const npsValue = parseFloat(nps || 0);
      const bonusEur = base + (invites * 0.2) + (moderation * 0.1) + (npsValue * 0.5);
      
      const result = await storage.upsertEmployeeKpi({
        employeeUserId,
        periodStart: new Date(periodStart),
        periodEnd: new Date(periodEnd),
        invitesCount: invites,
        moderationActions: moderation,
        contentPosts: posts,
        nps: npsValue.toString(),
        bonusEur: bonusEur.toString()
      });
      
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // Missions routes
  app.get("/api/missions", async (req, res) => {
    try {
      const status = req.query.status as string;
      const missions = await storage.getMissions(status);
      res.json(missions);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/missions", requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await storage.getProfile(req.user!.id);
      const userRole = profile?.role || 'user';
      
      // Admin-2: Only admin can create missions
      if (userRole !== 'admin') {
        return res.status(403).json({ error: "Admin privileges required" });
      }
      
      // Validate mission data
      const missionData = insertMissionSchema.parse({
        ...req.body,
        createdBy: req.user!.id
      });
      
      // Enforce per-mission cap of 100 points
      if (missionData.pointsReward > 100) {
        return res.status(400).json({ error: "Mission reward cannot exceed 100 points" });
      }
      
      const mission = await storage.createMission(missionData);
      
      await storage.createAuditLog({
        userId: req.user!.id,
        action: "mission_created",
        resource: "mission",
        resourceId: mission.id,
        details: { title: mission.title, pointsReward: mission.pointsReward }
      });
      
      res.json(mission);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.post("/api/missions/:id/book", requireAuth, async (req: AuthRequest, res) => {
    try {
      const missionId = req.params.id;
      const mission = await storage.getMission(missionId);
      
      if (!mission) {
        return res.status(404).json({ error: "Mission not found" });
      }
      
      if (mission.status !== 'active') {
        return res.status(400).json({ error: "Mission is not active" });
      }
      
      // Check if mission has reached maxBookings
      const currentBookings = await storage.getMissionBookings(missionId);
      if (mission.maxBookings && currentBookings.length >= mission.maxBookings) {
        return res.status(400).json({ error: "Mission has reached maximum bookings" });
      }
      
      // Check if user has already booked this mission
      const existingBooking = currentBookings.find(b => b.userId === req.user!.id);
      if (existingBooking) {
        return res.status(409).json({ error: "You have already booked this mission" });
      }
      
      const booking = await storage.bookMission({
        missionId,
        userId: req.user!.id,
        status: 'booked'
      });
      
      res.json(booking);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.post("/api/missions/:id/submit", requireAuth, async (req: AuthRequest, res) => {
    try {
      const { bookingId, evidence } = req.body;
      
      if (!evidence || !bookingId) {
        return res.status(400).json({ error: "Evidence and bookingId required" });
      }
      
      const booking = await storage.getMissionBooking(bookingId);
      if (!booking || booking.userId !== req.user!.id) {
        return res.status(403).json({ error: "Invalid booking" });
      }
      
      if (booking.status !== 'booked') {
        return res.status(400).json({ error: "Booking already submitted" });
      }
      
      const submission = await storage.submitMission({
        bookingId,
        evidence
      });
      
      res.json(submission);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.get("/api/missions/my-bookings", requireAuth, async (req: AuthRequest, res) => {
    try {
      const bookings = await storage.getUserMissionBookings(req.user!.id);
      res.json(bookings);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/missions/pending-submissions", requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await storage.getProfile(req.user!.id);
      const userRole = profile?.role || 'user';
      
      // Admin-2: Only admin can review submissions
      if (userRole !== 'admin') {
        return res.status(403).json({ error: "Admin privileges required" });
      }
      
      const submissions = await storage.getPendingMissionSubmissions();
      res.json(submissions);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/missions/:id/review", requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await storage.getProfile(req.user!.id);
      const userRole = profile?.role || 'user';
      
      // Admin-2: Only admin can review missions
      if (userRole !== 'admin') {
        return res.status(403).json({ error: "Admin privileges required" });
      }
      
      const { bookingId, approved, reviewNotes } = req.body;
      
      if (!bookingId || approved === undefined) {
        return res.status(400).json({ error: "bookingId and approved status required" });
      }
      
      await storage.reviewMissionSubmission(bookingId, approved, req.user!.id, reviewNotes);
      
      // Send notification to user
      const booking = await storage.getMissionBooking(bookingId);
      if (booking) {
        await storage.createNotification({
          userId: booking.userId,
          type: 'mission_reviewed',
          title: approved ? 'Misija patvirtinta!' : 'Misija atmesta',
          body: approved 
            ? 'Jūsų misija buvo patvirtinta ir taškai įskaityti.'
            : `Jūsų misija buvo atmesta. ${reviewNotes || ''}`,
          metadata: { bookingId, approved }
        });
      }
      
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // Forum routes
  app.get("/api/forum/threads", async (req, res) => {
    try {
      const category = req.query.category as string;
      const threads = await storage.getForumThreads(category);
      res.json(threads);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/forum/threads/:id", async (req, res) => {
    try {
      const thread = await storage.getForumThread(req.params.id);
      if (!thread) {
        return res.status(404).json({ error: "Thread not found" });
      }
      res.json(thread);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/forum/threads", requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await storage.getProfile(req.user!.id);
      const userLevel = profile?.level || 1;
      
      // L4+ can create threads
      if (userLevel < 4) {
        return res.status(403).json({ error: "Level 4 required to create threads" });
      }
      
      const threadData = insertForumThreadSchema.parse({
        ...req.body,
        authorId: req.user!.id
      });
      
      const thread = await storage.createForumThread(threadData);
      res.json(thread);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.get("/api/forum/threads/:id/posts", async (req, res) => {
    try {
      const posts = await storage.getForumPosts(req.params.id);
      res.json(posts);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/forum/posts", requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await storage.getProfile(req.user!.id);
      const userLevel = profile?.level || 1;
      
      // L2+ can comment
      if (userLevel < 2) {
        return res.status(403).json({ error: "Level 2 required to comment" });
      }
      
      const postData = insertForumPostSchema.parse({
        ...req.body,
        authorId: req.user!.id
      });
      
      const post = await storage.createForumPost(postData);
      res.json(post);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.get("/api/ballots/:id/discussion", async (req, res) => {
    try {
      const ballotId = req.params.id;
      let thread = await storage.getBallotDiscussionThread(ballotId);
      
      // Auto-create discussion thread if it doesn't exist
      if (!thread) {
        const ballot = await storage.getBallot(ballotId);
        if (ballot) {
          thread = await storage.createForumThread({
            title: `Diskusija: ${(ballot as any).title}`,
            body: 'Diskusijos tema šiam balsavimui',
            authorId: ballot.createdBy,
            category: 'vote_discussion',
            ballotId: ballot.id
          });
          
          // Update ballot with discussion thread ID
          await storage.updateBallot(ballotId, {
            discussionThreadId: thread.id
          });
        }
      }
      
      res.json(thread);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Notifications routes
  app.get("/api/notifications", requireAuth, async (req: AuthRequest, res) => {
    try {
      const unreadOnly = req.query.unreadOnly === 'true';
      const notifications = await storage.getUserNotifications(req.user!.id, unreadOnly);
      res.json(notifications);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/notifications/:id/read", requireAuth, async (req: AuthRequest, res) => {
    try {
      await storage.markNotificationAsRead(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/notifications/mark-all-read", requireAuth, async (req: AuthRequest, res) => {
    try {
      await storage.markAllNotificationsAsRead(req.user!.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Learning Module routes
  app.get("/api/learning/modules", requireAuth, async (req: AuthRequest, res) => {
    try {
      // If admin, return all modules; otherwise return user's progress
      const profile = await storage.getProfile(req.user!.id);
      
      if (profile?.role === "admin") {
        const modules = await storage.getLearningModules(false);
        res.json(modules);
      } else {
        const progress = await storage.getUserLearningProgress(req.user!.id);
        res.json(progress);
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/learning/modules", requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await storage.getProfile(req.user!.id);
      
      if (profile?.role !== "admin") {
        return res.status(403).json({ error: "Admin privileges required" });
      }

      const module = await storage.createLearningModule({
        title: req.body.title,
        description: req.body.description,
        videoPath: req.body.videoPath,
        pointsOnWatch: req.body.pointsOnWatch,
        orderIndex: req.body.orderIndex,
        requiresLevel: req.body.requiresLevel || 0,
        createdBy: req.user!.id,
      });
      
      res.json(module);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.delete("/api/learning/modules/:id", requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await storage.getProfile(req.user!.id);
      
      if (profile?.role !== "admin") {
        return res.status(403).json({ error: "Admin privileges required" });
      }

      await storage.deleteLearningModule(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/learning/progress", requireAuth, async (req: AuthRequest, res) => {
    try {
      const progress = await storage.getUserLearningProgress(req.user!.id);
      res.json(progress);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/learning/complete/:moduleId", requireAuth, async (req: AuthRequest, res) => {
    try {
      const { moduleId } = req.params;
      const module = await storage.getLearningModule(moduleId);
      
      if (!module) {
        return res.status(404).json({ error: "Module not found" });
      }

      // Award points and mark as complete
      await storage.addPoints(
        req.user!.id,
        module.pointsOnWatch,
        "video_watch",
        `Completed: ${module.title}`
      );

      await storage.completeLearningModule(
        req.user!.id,
        moduleId,
        module.pointsOnWatch
      );

      res.json({ success: true, points: module.pointsOnWatch });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
