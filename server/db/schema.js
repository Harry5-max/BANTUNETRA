import { pgTable, varchar, boolean, text, timestamp } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: varchar("id", { length: 255 }).primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 50 }).notNull().unique(),
  password: varchar("password", { length: 255 }).notNull(),
  role: varchar("role", { length: 50 }).notNull(),
  is_online: boolean("is_online").default(false),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const physicalRequests = pgTable("physical_requests", {
  id: varchar("id", { length: 255 }).primaryKey(),
  tunanetra_id: varchar("tunanetra_id", { length: 255 }).notNull(),
  relawan_id: varchar("relawan_id", { length: 255 }),
  latitude: varchar("latitude", { length: 100 }).notNull(),
  longitude: varchar("longitude", { length: 100 }).notNull(),
  address: text("address"),
  notes: text("notes"),
  status: varchar("status", { length: 50 }).default("PENDING"),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

