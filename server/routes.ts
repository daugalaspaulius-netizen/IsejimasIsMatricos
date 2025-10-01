import type { Express } from "express";
import { createServer, type Server } from "http";
import Stripe from "stripe";
import { Pool } from "pg";
import { storage } from "./storage";
import { insertBallotSchema, insertBallotVoteSchema, insertTreasuryTransactionSchema } from "@shared/schema";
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

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('Missing required Stripe secret: STRIPE_SECRET_KEY');
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2025-08-27.basil",
});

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
      
      // Check if user is admin (using isEmployee)
      if (!profile?.isEmployee) {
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
      
      // Check if user is admin (using isEmployee)
      if (!profile?.isEmployee) {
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
      
      // Check if user has active subscription
      const profile = await storage.getProfile(req.user!.id);
      if (!profile || !profile.subscriptionActive) {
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
        const secretLimit = ballot?.secretVoteLimit || 20;
        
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
        userId: req.user!.id,
        option,
        isSecret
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
        approvedBy: req.user!.id
      });
      
      const transaction = await storage.createTreasuryTransaction(transactionData);
      
      await storage.createAuditLog({
        userId: req.user!.id,
        action: "treasury_transaction",
        resource: "treasury",
        resourceId: transaction.id,
        details: { type: transaction.type, amount: transaction.amount, category: transaction.category }
      });
      
      res.json(transaction);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // Stripe subscription routes
  app.post('/api/create-subscription', requireAuth, async (req: AuthRequest, res) => {
    try {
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
      
      if (!profile?.isEmployee) {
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
      
      if (!['moderator', 'admin'].includes(userRole) && !profile?.isEmployee) {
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
      
      if (!['moderator', 'admin'].includes(userRole) && !profile?.isEmployee) {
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
      
      if (!['moderator', 'admin'].includes(userRole) && !profile?.isEmployee) {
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
      
      if (!['moderator', 'admin'].includes(userRole) && !profile?.isEmployee) {
        return res.status(403).json({ error: "Moderator privileges required" });
      }
      
      const { reportId } = req.body;
      await storage.updateModerationReport(reportId, {
        status: 'dismissed',
        reviewedBy: req.user!.id,
        reviewedAt: new Date()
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

  const httpServer = createServer(app);
  return httpServer;
}
