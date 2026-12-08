import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  date,
  timestamp,
  jsonb,
  unique,
  index,
} from "drizzle-orm/pg-core";

export const prayerRequests = pgTable(
  "prayer_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bodyHtml: text("body_html").notNull(),
    bodyText: text("body_text").notNull(),
    isAnonymous: boolean("is_anonymous").notNull().default(true),
    submitterName: text("submitter_name"),
    category: text("category"),
    isUrgent: boolean("is_urgent").notNull().default(false),
    urgentPushedAt: timestamp("urgent_pushed_at", { withTimezone: true }),
    prayedCount: integer("prayed_count").notNull().default(0),
    requestDate: date("request_date").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    // true while queued by hold-for-review mode; never shown or exported until approved
    pendingReview: boolean("pending_review").notNull().default(false),
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
    hiddenReason: text("hidden_reason"),
  },
  (t) => [index("prayer_requests_request_date_idx").on(t.requestDate)],
);

export const members = pgTable("members", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const rotationSlots = pgTable(
  "rotation_slots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    dutyDate: date("duty_date").notNull().unique(),
    memberId: uuid("member_id").references(() => members.id, { onDelete: "set null" }),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("rotation_slots_member_id_idx").on(t.memberId)],
);

export const prayedTaps = pgTable(
  "prayed_taps",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => prayerRequests.id, { onDelete: "cascade" }),
    deviceId: text("device_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("prayed_taps_request_device_uq").on(t.requestId, t.deviceId)],
);

export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    claimedMemberId: uuid("claimed_member_id").references(() => members.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("push_subscriptions_claimed_member_id_idx").on(t.claimedMemberId)],
);

export const rateLimitHits = pgTable(
  "rate_limit_hits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sourceHash: text("source_hash").notNull(),
    action: text("action").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("rate_limit_hits_lookup_idx").on(t.action, t.sourceHash, t.createdAt)],
);

export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  groupName: text("group_name").notNull().default("Prayer Group"),
  groupCodeHash: text("group_code_hash").notNull(),
  adminCodeHash: text("admin_code_hash").notNull(),
  holdForReview: boolean("hold_for_review").notNull().default(false),
  saltRotatedAt: timestamp("salt_rotated_at", { withTimezone: true }),
});

export const auditLog = pgTable("audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  action: text("action").notNull(),
  targetId: text("target_id"),
  detail: jsonb("detail"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type PrayerRequest = typeof prayerRequests.$inferSelect;
export type Member = typeof members.$inferSelect;
export type RotationSlot = typeof rotationSlots.$inferSelect;
