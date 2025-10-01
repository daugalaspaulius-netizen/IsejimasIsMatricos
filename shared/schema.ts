import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, timestamp, jsonb, uuid, decimal } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey(),
  userId: uuid("user_id").references(() => users.id).notNull(),
  displayName: text("display_name"),
  avatarUrl: text("avatar_url"),
  points: integer("points"),
  level: integer("level"),
  subscriptionActive: boolean("subscription_active"),
  subscriptionPlan: integer("subscription_plan"),
  referralCode: text("referral_code"),
  role: text("role"),
});

export const pointsLedger = pgTable("points_ledger", {
  id: integer("id").primaryKey(),
  userId: uuid("user_id").references(() => users.id),
  delta: integer("delta").notNull(),
  reasonCode: text("reason_code").notNull(),
  meta: jsonb("meta"),
  createdAt: timestamp("created_at"),
});

export const proposals = pgTable("proposals", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  authorId: uuid("author_id").references(() => users.id).notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  type: text("type").notNull(),
  status: text("status").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const ballots = pgTable("ballots", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  proposalId: uuid("proposal_id").references(() => proposals.id).notNull(),
  startsAt: timestamp("starts_at").notNull(),
  endsAt: timestamp("ends_at").notNull(),
  quorumPct: integer("quorum_pct").notNull(),
  secretCapPct: integer("secret_cap_pct").notNull(),
  createdBy: uuid("created_by").references(() => users.id).notNull(),
  discussionThreadId: uuid("discussion_thread_id").references(() => forumThreads.id),
});

export const ballotVotes = pgTable("ballot_votes", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  ballotId: uuid("ballot_id").references(() => ballots.id).notNull(),
  voterId: uuid("voter_id").references(() => users.id).notNull(),
  choice: text("choice").notNull(),
  visibility: text("visibility").notNull(), // 'public' or 'secret'
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const treasuryTransactions = pgTable("treasury_transactions", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  kind: text("kind").notNull(), // 'income', 'expense'
  bucket: text("bucket"), // 'subscription', 'platform', 'content', 'communication', 'employees'
  amountCents: integer("amount_cents").notNull(),
  description: text("description"),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id).notNull(),
  planEur: integer("plan_eur").notNull(),
  startedAt: timestamp("started_at").defaultNow(),
  expiresAt: timestamp("expires_at"),
  active: boolean("active").default(true).notNull(),
  provider: text("provider"),
});

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id),
  action: text("action").notNull(),
  resource: text("resource").notNull(),
  resourceId: text("resource_id"),
  details: jsonb("details"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const referrals = pgTable("referrals", {
  inviterId: uuid("inviter_id").notNull(),
  newUserId: uuid("new_user_id").notNull(),
  milestoneReached: boolean("milestone_reached"),
  createdAt: timestamp("created_at"),
  referrerUserId: uuid("referrer_user_id"),
  referredUserId: uuid("referred_user_id"),
  status: text("status"),
  referrerId: uuid("referrer_id"),
  referredId: uuid("referred_id"),
  referralCode: text("referral_code"),
  pointsAwarded: integer("points_awarded").notNull(),
});

export const moderationReports = pgTable("moderation_reports", {
  id: uuid("id").primaryKey(),
  reporterId: uuid("reporter_id").references(() => users.id),
  target: jsonb("target"),
  reason: text("reason"),
  status: text("status"),
  createdAt: timestamp("created_at"),
  targetType: text("target_type"),
  targetId: uuid("target_id"),
  details: text("details"),
  createdBy: uuid("created_by"),
  resolvedBy: uuid("resolved_by"),
  resolvedAt: timestamp("resolved_at"),
  contentType: text("content_type"),
  contentId: text("content_id"),
  contentHidden: boolean("content_hidden").default(false).notNull(),
});

export const employeeKpis = pgTable("employee_kpis", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  employeeUserId: uuid("employee_user_id").references(() => users.id).notNull(),
  periodStart: timestamp("period_start").notNull(),
  periodEnd: timestamp("period_end").notNull(),
  invitesCount: integer("invites_count").default(0).notNull(),
  contentPosts: integer("content_posts").default(0).notNull(),
  moderationActions: integer("moderation_actions").default(0).notNull(),
  nps: decimal("nps", { precision: 5, scale: 2 }),
  bonusEur: decimal("bonus_eur", { precision: 10, scale: 2 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const missions = pgTable("missions", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  description: text("description").notNull(),
  pointsReward: integer("points_reward").notNull(),
  maxBookings: integer("max_bookings"),
  requiresEvidence: boolean("requires_evidence").default(true).notNull(),
  status: text("status").notNull().default('active'), // 'active', 'paused', 'closed'
  createdBy: uuid("created_by").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const missionBookings = pgTable("mission_bookings", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  missionId: uuid("mission_id").references(() => missions.id).notNull(),
  userId: uuid("user_id").references(() => users.id).notNull(),
  status: text("status").notNull().default('booked'), // 'booked', 'submitted', 'approved', 'rejected'
  bookedAt: timestamp("booked_at").defaultNow().notNull(),
});

export const missionSubmissions = pgTable("mission_submissions", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  bookingId: uuid("booking_id").references(() => missionBookings.id).notNull(),
  evidence: text("evidence").notNull(),
  submittedAt: timestamp("submitted_at").defaultNow().notNull(),
  reviewedBy: uuid("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at"),
  reviewNotes: text("review_notes"),
});

export const forumThreads = pgTable("forum_threads", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  body: text("body").notNull(),
  authorId: uuid("author_id").references(() => users.id).notNull(),
  category: text("category").notNull(), // 'general', 'vote_discussion'
  ballotId: uuid("ballot_id").references(() => ballots.id),
  isPinned: boolean("is_pinned").default(false).notNull(),
  isLocked: boolean("is_locked").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const forumPosts = pgTable("forum_posts", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  threadId: uuid("thread_id").references(() => forumThreads.id).notNull(),
  authorId: uuid("author_id").references(() => users.id).notNull(),
  body: text("body").notNull(),
  isHidden: boolean("is_hidden").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id).notNull(),
  type: text("type").notNull(), // 'level_up', 'voting_enabled', 'mission_reviewed', 'subscription_active'
  title: text("title").notNull(),
  body: text("body").notNull(),
  isRead: boolean("is_read").default(false).notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const learningModules = pgTable("learning_modules", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  description: text("description").notNull(),
  videoPath: text("video_path").notNull(),
  pointsOnWatch: integer("points_on_watch").notNull().default(50),
  quizId: uuid("quiz_id"),
  orderIndex: integer("order_index").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  requiresLevel: integer("requires_level").default(0),
  createdBy: uuid("created_by").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const learningProgress = pgTable("learning_progress", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id).notNull(),
  moduleId: uuid("module_id").references(() => learningModules.id).notNull(),
  status: text("status").notNull().default('not_started'), // 'not_started', 'in_progress', 'completed'
  progress: integer("progress").default(0).notNull(), // 0-100
  watchedAt: timestamp("watched_at"),
  completedAt: timestamp("completed_at"),
  pointsAwarded: integer("points_awarded").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true });
export const insertProfileSchema = createInsertSchema(profiles).omit({ id: true });
export const insertPointsLedgerSchema = createInsertSchema(pointsLedger).omit({ id: true, createdAt: true });
export const insertProposalSchema = createInsertSchema(proposals).omit({ id: true, createdAt: true });
export const insertBallotSchema = createInsertSchema(ballots).omit({ id: true });
export const insertBallotVoteSchema = createInsertSchema(ballotVotes).omit({ id: true, createdAt: true });
export const insertTreasuryTransactionSchema = createInsertSchema(treasuryTransactions).omit({ id: true, createdAt: true });
export const insertSubscriptionSchema = createInsertSchema(subscriptions).omit({ id: true, startedAt: true });
export const insertAuditLogSchema = createInsertSchema(auditLogs).omit({ id: true, createdAt: true });
export const insertModerationReportSchema = createInsertSchema(moderationReports).omit({ 
  id: true, 
  createdAt: true,
  contentType: true,  // Generated column
  contentId: true     // Generated column
});
export const insertEmployeeKpiSchema = createInsertSchema(employeeKpis).omit({ id: true, createdAt: true });
export const insertMissionSchema = createInsertSchema(missions).omit({ id: true, createdAt: true });
export const insertMissionBookingSchema = createInsertSchema(missionBookings).omit({ id: true, bookedAt: true });
export const insertMissionSubmissionSchema = createInsertSchema(missionSubmissions).omit({ id: true, submittedAt: true });
export const insertForumThreadSchema = createInsertSchema(forumThreads).omit({ id: true, createdAt: true, updatedAt: true });
export const insertForumPostSchema = createInsertSchema(forumPosts).omit({ id: true, createdAt: true, updatedAt: true });
export const insertNotificationSchema = createInsertSchema(notifications).omit({ id: true, createdAt: true });
export const insertLearningModuleSchema = createInsertSchema(learningModules).omit({ id: true, createdAt: true, updatedAt: true });
export const insertLearningProgressSchema = createInsertSchema(learningProgress).omit({ id: true, createdAt: true, updatedAt: true });

// Types
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertProfile = z.infer<typeof insertProfileSchema>;
export type Profile = typeof profiles.$inferSelect;
export type InsertPointsLedger = z.infer<typeof insertPointsLedgerSchema>;
export type PointsLedger = typeof pointsLedger.$inferSelect;
export type InsertProposal = z.infer<typeof insertProposalSchema>;
export type Proposal = typeof proposals.$inferSelect;
export type InsertBallot = z.infer<typeof insertBallotSchema>;
export type Ballot = typeof ballots.$inferSelect;
export type InsertBallotVote = z.infer<typeof insertBallotVoteSchema>;
export type BallotVote = typeof ballotVotes.$inferSelect;
export type InsertTreasuryTransaction = z.infer<typeof insertTreasuryTransactionSchema>;
export type TreasuryTransaction = typeof treasuryTransactions.$inferSelect;
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;
export type Subscription = typeof subscriptions.$inferSelect;
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertModerationReport = z.infer<typeof insertModerationReportSchema>;
export type ModerationReport = typeof moderationReports.$inferSelect;
export type InsertEmployeeKpi = z.infer<typeof insertEmployeeKpiSchema>;
export type EmployeeKpi = typeof employeeKpis.$inferSelect;
export type InsertMission = z.infer<typeof insertMissionSchema>;
export type Mission = typeof missions.$inferSelect;
export type InsertMissionBooking = z.infer<typeof insertMissionBookingSchema>;
export type MissionBooking = typeof missionBookings.$inferSelect;
export type InsertMissionSubmission = z.infer<typeof insertMissionSubmissionSchema>;
export type MissionSubmission = typeof missionSubmissions.$inferSelect;
export type InsertForumThread = z.infer<typeof insertForumThreadSchema>;
export type ForumThread = typeof forumThreads.$inferSelect;
export type InsertForumPost = z.infer<typeof insertForumPostSchema>;
export type ForumPost = typeof forumPosts.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Notification = typeof notifications.$inferSelect;
export type InsertLearningModule = z.infer<typeof insertLearningModuleSchema>;
export type LearningModule = typeof learningModules.$inferSelect;
export type InsertLearningProgress = z.infer<typeof insertLearningProgressSchema>;
export type LearningProgress = typeof learningProgress.$inferSelect;
