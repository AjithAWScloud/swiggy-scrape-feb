import { pgTable, text, timestamp, integer, boolean, jsonb, varchar, uuid, decimal } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  username: varchar("username", { length: 255 }).notNull().unique(),
  restaurantName: varchar("restaurant_name", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).unique(),
  mobile: varchar("mobile", { length: 20 }).unique(),
  passwordHash: text("password_hash").notNull(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const locations = pgTable("locations", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 500 }).notNull(),
  address: text("address").notNull(),
  latitude: decimal("latitude", { precision: 10, scale: 8 }),
  longitude: decimal("longitude", { precision: 11, scale: 8 }),
  isMainBranch: boolean("is_main_branch").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const scrapingJobs = pgTable("scraping_jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  locationId: uuid("location_id").notNull().references(() => locations.id, { onDelete: "cascade" }),
  status: varchar("status", { length: 50 }).notNull().default("pending"),
  phase: varchar("phase", { length: 100 }),
  progress: integer("progress").default(0),
  totalRestaurants: integer("total_restaurants").default(0),
  scrapedRestaurants: integer("scraped_restaurants").default(0),
  errorMessage: text("error_message"),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const competitors = pgTable("competitors", {
  id: uuid("id").primaryKey().defaultRandom(),
  locationId: uuid("location_id").notNull().references(() => locations.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 255 }).notNull(),
  address: text("address"),
  googleMapsUrl: text("google_maps_url"),
  latitude: decimal("latitude", { precision: 10, scale: 8 }),
  longitude: decimal("longitude", { precision: 11, scale: 8 }),
  source: varchar("source", { length: 50 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const menuImages = pgTable("menu_images", {
  id: uuid("id").primaryKey().defaultRandom(),
  competitorId: uuid("competitor_id").notNull().references(() => competitors.id, { onDelete: "cascade" }),
  imageUrl: text("image_url").notNull(),
  localPath: text("local_path"),
  source: varchar("source", { length: 50 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  imageHash: varchar("image_hash", { length: 64 }),
  processed: boolean("processed").default(false).notNull(),
  processingError: text("processing_error"),
});

export const menuItems = pgTable("menu_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  competitorId: uuid("competitor_id").notNull().references(() => competitors.id, { onDelete: "cascade" }),
  dishName: varchar("dish_name", { length: 500 }).notNull(),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 10 }).default("INR").notNull(),
  source: varchar("source", { length: 50 }).notNull(),
  scrapedAt: timestamp("scraped_at").defaultNow().notNull(),
  confidenceScore: decimal("confidence_score", { precision: 5, scale: 2 }),
  ocrEngine: varchar("ocr_engine", { length: 50 }),
  menuImageId: uuid("menu_image_id").references(() => menuImages.id, { onDelete: "set null" }),
  needsReview: boolean("needs_review").default(false),
});

export const otpVerifications = pgTable("otp_verifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  identifier: varchar("identifier", { length: 255 }).notNull(),
  otp: varchar("otp", { length: 10 }).notNull(),
  type: varchar("type", { length: 20 }).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  verified: boolean("verified").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  locations: many(locations),
}));

export const locationsRelations = relations(locations, ({ one, many }) => ({
  user: one(users, {
    fields: [locations.userId],
    references: [users.id],
  }),
  scrapingJobs: many(scrapingJobs),
  competitors: many(competitors),
}));

export const scrapingJobsRelations = relations(scrapingJobs, ({ one }) => ({
  location: one(locations, {
    fields: [scrapingJobs.locationId],
    references: [locations.id],
  }),
}));

export const competitorsRelations = relations(competitors, ({ one, many }) => ({
  location: one(locations, {
    fields: [competitors.locationId],
    references: [locations.id],
  }),
  menuImages: many(menuImages),
  menuItems: many(menuItems),
}));

export const menuImagesRelations = relations(menuImages, ({ one }) => ({
  competitor: one(competitors, {
    fields: [menuImages.competitorId],
    references: [competitors.id],
  }),
}));

export const menuItemsRelations = relations(menuItems, ({ one }) => ({
  competitor: one(competitors, {
    fields: [menuItems.competitorId],
    references: [competitors.id],
  }),
}));
