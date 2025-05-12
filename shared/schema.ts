import { pgTable, text, serial, integer, numeric, jsonb, varchar, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// User schema (keeping the existing one)
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Sales data schema
export const salesData = pgTable("sales_data", {
  id: serial("id").primaryKey(),
  product: text("product").notNull(),
  brand: text("brand").notNull(),
  category: text("category").notNull(),
  market: text("market").notNull(),
  week: integer("week").notNull(),
  price_point: numeric("price_point", { precision: 10, scale: 2 }).notNull(),
  units: numeric("units").notNull(),
  revenue: numeric("revenue").notNull(),
  cost_per_unit: numeric("cost_per_unit").notNull(),
  cost_total: numeric("cost_total").notNull(),
});

export const insertSalesDataSchema = createInsertSchema(salesData).omit({
  id: true,
});

export type InsertSalesData = z.infer<typeof insertSalesDataSchema>;
export type SalesData = typeof salesData.$inferSelect;

// Facts table (unified with formulas)
export const facts = pgTable("facts", {
  fact_id: varchar("fact_id", { length: 100 }).primaryKey(), // Renamed from 'id' to 'fact_id'
  id_index: integer("id_index").notNull(), // Numeric part of the ID for easier tracking
  internal_name: varchar("internal_name", { length: 100 }).notNull(),
  user_friendly_name: varchar("user_friendly_name", { length: 255 }).notNull(),
  calculation: text("calculation").notNull(),
  is_core: boolean("is_core").notNull(), // core facts=true, formulas=false
  is_active: boolean("is_active").default(false).notNull(),
  formula_definition: jsonb("formula_definition"), // NULL for basic facts, populated for formulas
  formula_type: text("formula_type"), // NULL for basic facts, 'numerical'/'categorical' for formulas  
  aggregation: text("aggregation"), // NULL for basic facts, 'sum'/'weightedAverage' for formulas
  created_at: timestamp("created_at").defaultNow().notNull(),
  updated_at: timestamp("updated_at").defaultNow().notNull()
});

export const insertFactSchema = createInsertSchema(facts).omit({
  created_at: true,
  updated_at: true
});

export type InsertFact = z.infer<typeof insertFactSchema>;
export type Fact = typeof facts.$inferSelect;

// Formula schema
export const formulas = pgTable("formulas", {
  id: serial("id").primaryKey(), // Using 'id' to match existing database structure
  fact_id: varchar("fact_id", { length: 100 }).references(() => facts.fact_id), // Added fact_id reference
  name: text("name").notNull().unique(),
  type: text("type").notNull(), // 'numerical' or 'categorical'
  definition: jsonb("definition").notNull(),
  aggregation: text("aggregation").notNull(), // 'sum' or 'weightedAverage'
  created_at: text("created_at").notNull(),
  updated_at: text("updated_at").notNull(),
});

export const insertFormulaSchema = createInsertSchema(formulas).omit({
  id: true,
});

export type InsertFormula = z.infer<typeof insertFormulaSchema>;
export type Formula = typeof formulas.$inferSelect;

// Active mappings table
export const activeMappings = pgTable("active_mappings", {
  internal_name: varchar("internal_name", { length: 100 }).primaryKey(),
  fact_id: varchar("fact_id", { length: 100 }).notNull().references(() => facts.fact_id),
  mapped_at: timestamp("mapped_at").defaultNow().notNull(),
  mapped_by: varchar("mapped_by", { length: 100 }).notNull()
});

export const insertActiveMappingSchema = createInsertSchema(activeMappings).omit({
  mapped_at: true
});

export type InsertActiveMapping = z.infer<typeof insertActiveMappingSchema>;
export type ActiveMapping = typeof activeMappings.$inferSelect;

// Fact versions table
export const factVersions = pgTable("fact_versions", {
  version_id: serial("version_id").primaryKey(),
  fact_id: varchar("fact_id", { length: 100 }).notNull().references(() => facts.fact_id),
  calculation: text("calculation").notNull(),
  user_friendly_name: varchar("user_friendly_name", { length: 255 }).notNull(),
  updated_at: timestamp("updated_at").defaultNow().notNull(),
  updated_by: varchar("updated_by", { length: 100 }).notNull()
});

export const insertFactVersionSchema = createInsertSchema(factVersions).omit({
  version_id: true,
  updated_at: true
});

export type InsertFactVersion = z.infer<typeof insertFactVersionSchema>;
export type FactVersion = typeof factVersions.$inferSelect;

// Numerical formula element schema
export const numericalFormulaElementSchema = z.object({
  left: z.string(),
  leftFactId: z.string().optional(), // Store the specific fact ID being used
  operator: z.enum(["+", "-", "*", "/"]),
  rightType: z.enum(["fact", "constant"]),
  right: z.string().optional(),
  rightFactId: z.string().optional(), // Store the specific fact ID being used
  rightValue: z.number().optional(),
});

export type NumericalFormulaElement = z.infer<typeof numericalFormulaElementSchema>;

// Categorical formula schema
export const categoricalFormulaSchema = z.object({
  condition: z.object({
    fact: z.string(),
    operator: z.enum([">", ">=", "<", "<=", "=", "!="]),
    value: z.number(),
  }),
  thenValue: z.string(),
  elseValue: z.string(),
});

export type CategoricalFormula = z.infer<typeof categoricalFormulaSchema>;

// Formula definition schema
export const formulaDefinitionSchema = z.object({
  type: z.enum(["numerical", "categorical"]),
  elements: z.array(numericalFormulaElementSchema).optional(),
  categorical: categoricalFormulaSchema.optional(),
  aggregation: z.enum(["sum", "weightedAverage"]),
});

export type FormulaDefinition = z.infer<typeof formulaDefinitionSchema>;
