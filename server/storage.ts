import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { eq, desc, and, or, count, sum, sql } from "drizzle-orm";
import { 
  users, profiles, pointsLedger, ballots, ballotVotes, treasuryTransactions, 
  subscriptions, auditLogs,
  type User, type Profile, type InsertUser, type InsertProfile, 
  type InsertPointsLedger, type InsertBallot, type InsertBallotVote,
  type InsertTreasuryTransaction, type InsertSubscription, type InsertAuditLog,
  type Ballot, type BallotVote, type TreasuryTransaction, type PointsLedger
} from "@shared/schema";

// Use Replit database if DATABASE_URL is not properly set
const databaseUrl = process.env.DATABASE_URL?.includes('[YOUR-PASSWORD]')
  ? `postgresql://${process.env.PGUSER}:${process.env.PGPASSWORD}@${process.env.PGHOST}:${process.env.PGPORT}/${process.env.PGDATABASE}`
  : process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL or PG* environment variables are required");
}

const pool = new Pool({ connectionString: databaseUrl });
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
    const result = await db
      .update(users)
      .set({ stripeCustomerId: customerId })
      .where(eq(users.id, userId))
      .returning();
    return result[0];
  }

  async getProfile(userId: string): Promise<Profile | undefined> {
    const result = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
    return result[0];
  }

  async createProfile(profile: InsertProfile): Promise<Profile> {
    const result = await db.insert(profiles).values(profile).returning();
    return result[0];
  }

  async updateProfile(userId: string, updates: Partial<Profile>): Promise<Profile> {
    const result = await db
      .update(profiles)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(profiles.userId, userId))
      .returning();
    return result[0];
  }

  async addPoints(userId: string, points: number, action: string, description?: string): Promise<void> {
    await db.transaction(async (tx) => {
      // Add points to ledger
      await tx.insert(pointsLedger).values({
        userId,
        action,
        points,
        description,
      });

      // Update profile total points
      await tx
        .update(profiles)
        .set({
          totalPoints: sql`${profiles.totalPoints} + ${points}`,
          currentLevel: sql`GREATEST(1, FLOOR((${profiles.totalPoints} + ${points}) / 100) + 1)`,
          updatedAt: new Date(),
        })
        .where(eq(profiles.userId, userId));
    });
  }

  async getBallots(status?: string): Promise<Ballot[]> {
    const query = db.select().from(ballots);
    if (status) {
      query.where(eq(ballots.status, status));
    }
    return query.orderBy(desc(ballots.createdAt));
  }

  async getBallot(id: string): Promise<Ballot | undefined> {
    const result = await db.select().from(ballots).where(eq(ballots.id, id)).limit(1);
    return result[0];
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
      .where(eq(profiles.subscriptionStatus, "active"));
    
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
        income: sum(sql`CASE WHEN type = 'income' THEN amount ELSE 0 END`),
        expenses: sum(sql`CASE WHEN type = 'expense' THEN amount ELSE 0 END`),
      })
      .from(treasuryTransactions);
    
    const income = Number(result[0].income) || 0;
    const expenses = Number(result[0].expenses) || 0;
    return income - expenses;
  }

  async getMonthlyContributions(): Promise<number> {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const result = await db
      .select({ total: sum(treasuryTransactions.amount) })
      .from(treasuryTransactions)
      .where(
        and(
          eq(treasuryTransactions.type, "income"),
          eq(treasuryTransactions.category, "subscription"),
          sql`${treasuryTransactions.createdAt} >= ${startOfMonth}`
        )
      );

    return Number(result[0].total) || 0;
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
      .orderBy(desc(profiles.totalPoints))
      .limit(limit);

    return result.map(row => ({ ...row.profiles, user: row.users }));
  }

  async processReferral(referralCode: string, referredUserId: string): Promise<void> {
    await pool.query(
      'SELECT create_referral_by_code($1, $2)',
      [referralCode, referredUserId]
    );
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
}

export const storage = new DatabaseStorage();
