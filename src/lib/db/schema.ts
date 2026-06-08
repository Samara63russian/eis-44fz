import {
  boolean,
  date,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const regions = pgTable("regions", {
  code: varchar("code", { length: 2 }).primaryKey(),
  name: text("name").notNull(),
  federalDistrict: text("federal_district"),
});

export const okpd2Codes = pgTable("okpd2_codes", {
  code: varchar("code", { length: 20 }).primaryKey(),
  name: text("name").notNull(),
  parentCode: varchar("parent_code", { length: 20 }),
});

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  inn: varchar("inn", { length: 12 }).unique(),
  kpp: varchar("kpp", { length: 9 }),
  ogrn: varchar("ogrn", { length: 15 }),
  fullName: text("full_name").notNull(),
  shortName: text("short_name"),
  regionCode: varchar("region_code", { length: 2 }),
  eisOrgId: varchar("eis_org_id", { length: 20 }),
  eisOrgCode: varchar("eis_org_code", { length: 20 }),
  legalAddress: text("legal_address"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const procurements = pgTable("procurements", {
  id: uuid("id").primaryKey().defaultRandom(),
  regNumber: varchar("reg_number", { length: 30 }).notNull().unique(),
  documentType: varchar("document_type", { length: 50 }).notNull(),
  procedureType: varchar("procedure_type", { length: 50 }),
  status: varchar("status", { length: 50 }),
  publishDate: timestamp("publish_date", { withTimezone: true }),
  updateDate: timestamp("update_date", { withTimezone: true }),
  endDate: timestamp("end_date", { withTimezone: true }),
  name: text("name").notNull(),
  maxPrice: numeric("max_price", { precision: 18, scale: 2 }),
  currency: varchar("currency", { length: 3 }).default("RUB"),
  customerId: uuid("customer_id"),
  regionCode: varchar("region_code", { length: 2 }),
  placingWay: varchar("placing_way", { length: 100 }),
  isEmergency: boolean("is_emergency").default(false),
  href: text("href"),
  syncedAt: timestamp("synced_at", { withTimezone: true }).defaultNow().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const procurementLots = pgTable("procurement_lots", {
  id: uuid("id").primaryKey().defaultRandom(),
  procurementId: uuid("procurement_id").notNull(),
  lotNumber: integer("lot_number").notNull(),
  name: text("name"),
  maxPrice: numeric("max_price", { precision: 18, scale: 2 }),
  currency: varchar("currency", { length: 3 }).default("RUB"),
  okpd2Code: varchar("okpd2_code", { length: 20 }),
  okpd2Name: text("okpd2_name"),
});

export const contracts = pgTable("contracts", {
  id: uuid("id").primaryKey().defaultRandom(),
  regNumber: varchar("reg_number", { length: 30 }).notNull().unique(),
  procurementId: uuid("procurement_id"),
  signDate: date("sign_date"),
  publishDate: timestamp("publish_date", { withTimezone: true }),
  price: numeric("price", { precision: 18, scale: 2 }),
  currency: varchar("currency", { length: 3 }).default("RUB"),
  status: varchar("status", { length: 50 }),
  customerId: uuid("customer_id"),
  supplierId: uuid("supplier_id"),
  subject: text("subject"),
  executionEndDate: date("execution_end_date"),
  regionCode: varchar("region_code", { length: 2 }),
  syncedAt: timestamp("synced_at", { withTimezone: true }).defaultNow().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const syncJobs = pgTable("sync_jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  jobType: varchar("job_type", { length: 50 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  regionCode: varchar("region_code", { length: 2 }),
  targetDate: date("target_date"),
  documentType: varchar("document_type", { length: 50 }),
  params: jsonb("params").default({}),
  recordsFound: integer("records_found").default(0),
  recordsSaved: integer("records_saved").default(0),
  errorMessage: text("error_message"),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const platformAccounts = pgTable("platform_accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  platform: varchar("platform", { length: 20 }).notNull(),
  externalId: varchar("external_id", { length: 100 }).notNull(),
  displayName: text("display_name"),
  username: varchar("username", { length: 100 }),
  metadata: jsonb("metadata").default({}),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const userSearchProfiles = pgTable("user_search_profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  name: varchar("name", { length: 100 }).notNull().default("Мой профиль"),
  includeKeywords: text("include_keywords").array().default([]),
  excludeKeywords: text("exclude_keywords").array().default([]),
  regionCodes: text("region_codes").array().default([]),
  okpd2Codes: text("okpd2_codes").array().default([]),
  minPrice: numeric("min_price", { precision: 18, scale: 2 }),
  maxPrice: numeric("max_price", { precision: 18, scale: 2 }),
  procedureTypes: text("procedure_types").array().default([]),
  isActive: boolean("is_active").default(true),
  notifyTelegram: boolean("notify_telegram").default(true),
  notifyVkteams: boolean("notify_vkteams").default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const userNotifications = pgTable("user_notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  profileId: uuid("profile_id"),
  procurementId: uuid("procurement_id").notNull(),
  platform: varchar("platform", { length: 20 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type Procurement = typeof procurements.$inferSelect;
export type Organization = typeof organizations.$inferSelect;
export type Region = typeof regions.$inferSelect;
export type SyncJob = typeof syncJobs.$inferSelect;
export type User = typeof users.$inferSelect;
export type UserSearchProfile = typeof userSearchProfiles.$inferSelect;
