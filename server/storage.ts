import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { eq, desc, and, or, count, sum, sql } from "drizzle-orm";
import { 
  users, profiles, pointsLedger, ballots, ballotVotes, treasuryTransactions, 
  subscriptions, auditLogs, moderationReports, referrals, employeeKpis,
  type User, type Profile, type InsertUser, type InsertProfile, 
  type InsertPointsLedger, type InsertBallot, type InsertBallotVote,
  type InsertTreasuryTransaction, type InsertSubscription, type InsertAuditLog,
  type Ballot, type BallotVote, type TreasuryTransaction, type PointsLedger,
  type InsertModerationReport, type ModerationReport, type InsertEmployeeKpi, type EmployeeKpi
} from "@shared/schema";

// Use Replit database if DATABASE_URL is not properly set
const databaseUrl = process.env.DATABASE_URL?.includes('[YOUR-PASSWORD]')
  ? `postgresql://${process.env.PGUSER}:${process.env.PGPASSWORD}@${process.env.PGHOST}:${process.env.PGPORT}/${process.env.PGDATABASE}`
  : process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL or PG* environment variables are required");
}

// Configure Pool - conditionally enable SSL based on connection string
const poolConfig: any = { connectionString: databaseUrl };

// Enable SSL if sslmode=require OR if it's a Supabase database (supabase.com)
if (databaseUrl.includes('sslmode=require') || databaseUrl.includes('supabase.com')) {
  poolConfig.ssl = { rejectUnauthorized: false };
}

const pool = new Pool(poolConfig);
const db = drizzle(pool);

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateStripeCustomerId(userId: string, customerId: string): Promise<User>;
  
  // Profiles
  getProfile(userId: string): Promise<Profile | undefined>;
  createProfile(profile: InsertProfile): Promise<Profile>;
  updateProfile(userId: string, updates: Partial<Profile>): Promise<Profile>;
  addPoints(userId: string, points: number, action: string, description?: string): Promise<void>;
  
  // Ballots & Voting
  getBallots(status?: string): Promise<Ballot[]>;
  getBallot(id: string): Promise<Ballot | undefined>;
  createBallot(ballot: InsertBallot): Promise<Ballot>;
  updateBallot(id: string, updates: Partial<Ballot>): Promise<Ballot>;
  vote(vote: InsertBallotVote): Promise<void>;
  getBallotVotes(ballotId: string): Promise<BallotVote[]>;
  hasUserVoted(ballotId: string, userId: string): Promise<boolean>;
  getBallotStats(ballotId: string): Promise<{
    totalVotes: number;
    secretVotes: number;
    quorumMet: boolean;
    voteCounts: Record<string, number>;
    eligibleVoters: number;
    participationPercentage: number;
  }>;
  
  // Treasury
  getTreasuryTransactions(limit?: number): Promise<TreasuryTransaction[]>;
  createTreasuryTransaction(transaction: InsertTreasuryTransaction): Promise<TreasuryTransaction>;
  getTreasuryBalance(): Promise<number>;
  getMonthlyContributions(): Promise<number>;
  
  // Subscriptions
  getSubscription(userId: string): Promise<any>;
  createSubscription(subscription: InsertSubscription): Promise<any>;
  updateSubscription(userId: string, updates: Partial<any>): Promise<any>;
  
  // Audit Logs
  createAuditLog(log: InsertAuditLog): Promise<void>;
  
  // Levels & Points
  getPointsHistory(userId: string, limit?: number): Promise<PointsLedger[]>;
  getLeaderboard(limit?: number): Promise<Array<Profile & { user: User }>>;
  
  // Referrals
  processReferral(referralCode: string, referredUserId: string): Promise<void>;
  getReferrals(limit?: number): Promise<any[]>;
  
  // Moderation
  createModerationReport(report: InsertModerationReport): Promise<ModerationReport>;
  getModerationReports(status?: string): Promise<any[]>;
  updateModerationReport(id: string, updates: Partial<ModerationReport>): Promise<void>;
  hideContent(contentType: string, contentId: string, reportId: string, userId: string): Promise<void>;
  unhideContent(contentType: string, contentId: string): Promise<void>;
  isContentHidden(contentType: string, contentId: string): Promise<boolean>;
  getReportCountForUser(userId: string, hoursAgo: number): Promise<number>;
  
  // Employee KPIs
  getEmployeeKpis(from: string, to: string): Promise<any[]>;
  upsertEmployeeKpi(kpi: Partial<InsertEmployeeKpi>): Promise<EmployeeKpi>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return result[0];
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return result[0];
  }

  async createUser(user: InsertUser): Promise<User> {
    const result = await db.insert(users).values(user).returning();
    return result[0];
  }

  async updateStripeCustomerId(userId: string, customerId: string): Promise<User> {
    // Stripe customer ID not stored in users table for this Supabase setup
    // Just return the user as-is
    const user = await this.getUser(userId);
    return user!;
  }

  async getProfile(userId: string): Promise<Profile | undefined> {
    const result = await pool.query(
      `SELECT 
        id,
        user_id as "userId",
        display_name as "displayName",
        COALESCE(total_points, 0) as points,
        COALESCE(current_level, 1) as level,
        role,
        referral_code as "referralCode"
      FROM app_profiles 
      WHERE user_id = $1
      LIMIT 1`,
      [userId]
    );
    
    const row = result.rows[0];
    if (!row) return undefined;
    
    // Normalize response with null-safe mapping and type conversion
    return {
      id: row.id,
      userId: row.userId,
      displayName: row.displayName,
      points: parseInt(row.points) || 0,
      level: parseInt(row.level) || 1,
      role: row.role ?? 'user',
      referralCode: row.referralCode,
      subscriptionActive: null,
      subscriptionPlan: null
    } as Profile;
  }

  async createProfile(profile: InsertProfile): Promise<Profile> {
    const profileData = {
      id: sql`gen_random_uuid()`,
      ...profile,
      points: profile.points ?? 0,
      level: profile.level ?? 1,
      role: profile.role ?? 'user',
    };
    const result = await db.insert(profiles).values(profileData).returning();
    return result[0];
  }

  async updateProfile(userId: string, updates: Partial<Profile>): Promise<Profile> {
    const result = await db
      .update(profiles)
      .set(updates)
      .where(eq(profiles.userId, userId))
      .returning();
    return result[0] as any;
  }

  async addPoints(userId: string, points: number, action: string, description?: string): Promise<void> {
    await db.transaction(async (tx) => {
      // Add points to ledger
      await tx.insert(pointsLedger).values({
        userId,
        delta: points,
        reasonCode: action,
        meta: description ? { description } : null,
      });

      // Update profile total points
      await tx
        .update(profiles)
        .set({
          points: sql`COALESCE(${profiles.points}, 0) + ${points}`,
          level: sql`GREATEST(1, FLOOR((COALESCE(${profiles.points}, 0) + ${points}) / 100) + 1)`,
        })
        .where(eq(profiles.userId, userId));
    });
  }

  async getBallots(status?: string): Promise<Ballot[]> {
    // Ballots are joined with proposals in the database
    const query = status
      ? `SELECT b.*, p.title, p.body, p.author_id as "authorId", p.status as "proposalStatus"
         FROM ballots b
         INNER JOIN proposals p ON b.proposal_id = p.id
         WHERE p.status = $1
         ORDER BY b.starts_at DESC`
      : `SELECT b.*, p.title, p.body, p.author_id as "authorId", p.status as "proposalStatus"
         FROM ballots b
         INNER JOIN proposals p ON b.proposal_id = p.id
         ORDER BY b.starts_at DESC`;
    
    const result = status ? await pool.query(query, [status]) : await pool.query(query);
    return result.rows as any[];
  }

  async getBallot(id: string): Promise<Ballot | undefined> {
    const result = await pool.query(
      `SELECT b.*, p.title, p.body, p.author_id as "authorId", p.status as "proposalStatus"
       FROM ballots b
       INNER JOIN proposals p ON b.proposal_id = p.id
       WHERE b.id = $1
       LIMIT 1`,
      [id]
    );
    return result.rows[0];
  }

  async createBallot(ballot: InsertBallot): Promise<Ballot> {
    const result = await db.insert(ballots).values(ballot).returning();
    return result[0];
  }

  async updateBallot(id: string, updates: Partial<Ballot>): Promise<Ballot> {
    const result = await db
      .update(ballots)
      .set(updates)
      .where(eq(ballots.id, id))
      .returning();
    return result[0];
  }

  async vote(vote: InsertBallotVote): Promise<void> {
    await db.insert(ballotVotes).values(vote);
  }

  async getBallotVotes(ballotId: string): Promise<BallotVote[]> {
    return db.select().from(ballotVotes).where(eq(ballotVotes.ballotId, ballotId));
  }

  async hasUserVoted(ballotId: string, userId: string): Promise<boolean> {
    const result = await db
      .select({ count: count() })
      .from(ballotVotes)
      .where(and(eq(ballotVotes.ballotId, ballotId), eq(ballotVotes.userId, userId)));
    return result[0].count > 0;
  }

  async getBallotStats(ballotId: string): Promise<{
    totalVotes: number;
    secretVotes: number;
    quorumMet: boolean;
    voteCounts: Record<string, number>;
    eligibleVoters: number;
    participationPercentage: number;
  }> {
    const votes = await this.getBallotVotes(ballotId);
    const ballot = await this.getBallot(ballotId);
    
    const totalVotes = votes.length;
    const secretVotes = votes.filter(v => v.isSecret).length;
    
    // Calculate total eligible voters (active subscribers)
    const eligibleVotersResult = await db
      .select({ count: count() })
      .from(profiles)
      .where(eq(profiles.subscriptionActive, true));
    
    const eligibleVoters = eligibleVotersResult[0].count;
    const participationPercentage = eligibleVoters > 0 ? (totalVotes / eligibleVoters) * 100 : 0;
    const quorumMet = participationPercentage >= (ballot?.quorumRequired || 70);
    
    const voteCounts = votes.reduce((acc, vote) => {
      if (!vote.isSecret) {
        acc[vote.option] = (acc[vote.option] || 0) + 1;
      }
      return acc;
    }, {} as Record<string, number>);

    return { totalVotes, secretVotes, quorumMet, voteCounts, eligibleVoters, participationPercentage };
  }

  async getTreasuryTransactions(limit = 50): Promise<TreasuryTransaction[]> {
    return db
      .select()
      .from(treasuryTransactions)
      .orderBy(desc(treasuryTransactions.createdAt))
      .limit(limit);
  }

  async createTreasuryTransaction(transaction: InsertTreasuryTransaction): Promise<TreasuryTransaction> {
    const result = await db.insert(treasuryTransactions).values(transaction).returning();
    return result[0];
  }

  async getTreasuryBalance(): Promise<number> {
    const result = await db
      .select({
        income: sum(sql`CASE WHEN kind = 'income' THEN amount_cents ELSE 0 END`),
        expenses: sum(sql`CASE WHEN kind = 'expense' THEN amount_cents ELSE 0 END`),
      })
      .from(treasuryTransactions);
    
    const income = Number(result[0].income) || 0;
    const expenses = Number(result[0].expenses) || 0;
    return (income - expenses) / 100; // Convert cents to euros
  }

  async getMonthlyContributions(): Promise<number> {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const result = await db
      .select({ total: sum(treasuryTransactions.amountCents) })
      .from(treasuryTransactions)
      .where(
        and(
          eq(treasuryTransactions.kind, "income"),
          eq(treasuryTransactions.bucket, "subscription"),
          sql`${treasuryTransactions.createdAt} >= ${startOfMonth}`
        )
      );

    return (Number(result[0].total) || 0) / 100; // Convert cents to euros
  }

  async getSubscription(userId: string): Promise<any> {
    const result = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1);
    return result[0];
  }

  async createSubscription(subscription: InsertSubscription): Promise<any> {
    const result = await db.insert(subscriptions).values(subscription).returning();
    return result[0];
  }

  async updateSubscription(userId: string, updates: Partial<any>): Promise<any> {
    const result = await db
      .update(subscriptions)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(subscriptions.userId, userId))
      .returning();
    return result[0];
  }

  async createAuditLog(log: InsertAuditLog): Promise<void> {
    await db.insert(auditLogs).values(log);
  }

  async getPointsHistory(userId: string, limit = 20): Promise<PointsLedger[]> {
    return db
      .select()
      .from(pointsLedger)
      .where(eq(pointsLedger.userId, userId))
      .orderBy(desc(pointsLedger.createdAt))
      .limit(limit);
  }

  async getLeaderboard(limit = 10): Promise<Array<Profile & { user: User }>> {
    const result = await db
      .select()
      .from(profiles)
      .innerJoin(users, eq(profiles.userId, users.id))
      .orderBy(desc(profiles.points))
      .limit(limit);

    return result.map(row => ({ ...row.profiles, user: row.users }));
  }

  async processReferral(referralCode: string, referredUserId: string): Promise<void> {
    await db.transaction(async (tx) => {
      // Find the referrer by referral code (using first 8 chars of their user_id)
      const referrer = await tx
        .select()
        .from(profiles)
        .where(eq(sql`SUBSTRING(${profiles.userId}::text, 1, 8)`, referralCode))
        .limit(1);

      if (!referrer || referrer.length === 0) {
        throw new Error('Invalid referral code');
      }

      const referrerId = referrer[0].userId;

      // Create referral record using only non-generated columns
      await tx.insert(referrals).values({
        inviterId: referrerId,
        newUserId: referredUserId,
        referralCode,
        pointsAwarded: 100,
        status: 'credited'
      });

      // Award points to referrer
      await tx.insert(pointsLedger).values({
        userId: referrerId,
        delta: 100,
        reasonCode: 'referral',
        meta: { referredUserId }
      });

      // Update referrer's points
      await tx
        .update(profiles)
        .set({
          points: sql`COALESCE(${profiles.points}, 0) + 100`,
          level: sql`GREATEST(1, FLOOR((COALESCE(${profiles.points}, 0) + 100) / 100) + 1)`,
        })
        .where(eq(profiles.userId, referrerId));
    });
  }

  async getReferrals(limit = 50): Promise<any[]> {
    const result = await pool.query(
      `SELECT r.*, 
        u1.username as referrer_username, 
        u2.username as referred_username
      FROM referrals r
      LEFT JOIN users u1 ON r.referrer_id = u1.id
      LEFT JOIN users u2 ON r.referred_id = u2.id
      ORDER BY r.created_at DESC
      LIMIT $1`,
      [limit]
    );
    return result.rows;
  }

  async createModerationReport(report: InsertModerationReport): Promise<ModerationReport> {
    const result = await db.insert(moderationReports).values(report).returning();
    return result[0];
  }

  async getModerationReports(status?: string): Promise<any[]> {
    const query = status
      ? `SELECT mr.*, u.username as reporter_username, r.username as reviewer_username
         FROM moderation_reports mr
         LEFT JOIN users u ON mr.reporter_id = u.id
         LEFT JOIN users r ON mr.reviewed_by = r.id
         WHERE mr.status = $1
         ORDER BY mr.created_at DESC`
      : `SELECT mr.*, u.username as reporter_username, r.username as reviewer_username
         FROM moderation_reports mr
         LEFT JOIN users u ON mr.reporter_id = u.id
         LEFT JOIN users r ON mr.reviewed_by = r.id
         ORDER BY mr.created_at DESC`;

    const result = status
      ? await pool.query(query, [status])
      : await pool.query(query);
    
    return result.rows;
  }

  async updateModerationReport(id: string, updates: Partial<ModerationReport>): Promise<void> {
    await db
      .update(moderationReports)
      .set(updates)
      .where(eq(moderationReports.id, id));
  }

  async hideContent(contentType: string, contentId: string, reportId: string, userId: string): Promise<void> {
    await pool.query('SELECT public.hide_content($1::text, $2::text)', [contentType, contentId]);
    
    await this.updateModerationReport(reportId, {
      status: 'reviewed',
      resolvedBy: userId,
      resolvedAt: new Date(),
      contentHidden: true
    });
  }

  async unhideContent(contentType: string, contentId: string): Promise<void> {
    await pool.query('SELECT public.unhide_content($1::text, $2::text)', [contentType, contentId]);
  }

  async isContentHidden(contentType: string, contentId: string): Promise<boolean> {
    const result = await pool.query(
      'SELECT EXISTS(SELECT 1 FROM hidden_content WHERE content_type = $1 AND content_id = $2) as is_hidden',
      [contentType, contentId]
    );
    return result.rows[0]?.is_hidden || false;
  }

  async getReportCountForUser(userId: string, hoursAgo: number): Promise<number> {
    const result = await pool.query(
      `SELECT COUNT(*) as count FROM moderation_reports 
       WHERE reporter_id = $1 
       AND created_at > NOW() - INTERVAL '${hoursAgo} hours'`,
      [userId]
    );
    return parseInt(result.rows[0]?.count || '0');
  }

  async getEmployeeKpis(from: string, to: string): Promise<any[]> {
    const result = await pool.query(
      `SELECT 
        ek.*,
        p.display_name as "employeeName",
        p.user_id as "employeeUserId",
        COALESCE(
          (SELECT COUNT(*) FROM referrals 
           WHERE inviter_id = p.user_id 
           AND status = 'credited'
           AND created_at BETWEEN $1::date AND $2::date),
          0
        ) as calculated_invites,
        COALESCE(
          (SELECT COUNT(*) FROM moderation_reports 
           WHERE resolved_by = p.user_id 
           AND status = 'closed'
           AND resolved_at BETWEEN $1::date AND $2::date),
          0
        ) as calculated_moderation
      FROM profiles p
      LEFT JOIN employee_kpis ek ON ek.employee_user_id = p.user_id 
        AND ek.period_start = $1::date 
        AND ek.period_end = $2::date
      WHERE p.role = 'admin'
      ORDER BY p.display_name`,
      [from, to]
    );
    return result.rows;
  }

  async upsertEmployeeKpi(kpi: Partial<InsertEmployeeKpi>): Promise<EmployeeKpi> {
    // Check if record exists
    const existing = await pool.query(
      `SELECT id FROM employee_kpis 
       WHERE employee_user_id = $1 AND period_start = $2 AND period_end = $3`,
      [kpi.employeeUserId, kpi.periodStart, kpi.periodEnd]
    );

    if (existing.rows.length > 0) {
      // Update existing record
      const result = await pool.query(
        `UPDATE employee_kpis 
         SET invites_count = $4, content_posts = $5, moderation_actions = $6, nps = $7, bonus_eur = $8
         WHERE id = $1
         RETURNING *`,
        [
          existing.rows[0].id,
          kpi.invitesCount,
          kpi.contentPosts,
          kpi.moderationActions,
          kpi.nps,
          kpi.bonusEur
        ]
      );
      return result.rows[0];
    } else {
      // Insert new record
      const result = await pool.query(
        `INSERT INTO employee_kpis (
          employee_user_id, period_start, period_end, 
          invites_count, content_posts, moderation_actions, nps, bonus_eur
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *`,
        [
          kpi.employeeUserId,
          kpi.periodStart,
          kpi.periodEnd,
          kpi.invitesCount,
          kpi.contentPosts,
          kpi.moderationActions,
          kpi.nps,
          kpi.bonusEur
        ]
      );
      return result.rows[0];
    }
  }
}

export const storage = new DatabaseStorage();
