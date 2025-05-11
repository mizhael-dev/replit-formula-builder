import { pgTable, text, serial, integer, numeric, jsonb } from "drizzle-orm/pg-core";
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

// Formula schema
export const formulas = pgTable("formulas", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  type: text("type").notNull(), // 'numerical' or 'categorical'
  definition: jsonb("definition").notNull(),
  aggregation: text("aggregation").notNull(), // 'sum' or 'weightedAverage'
  created_at: numeric("created_at").notNull(),
  updated_at: numeric("updated_at").notNull(),
});

export const insertFormulaSchema = createInsertSchema(formulas).omit({
  id: true,
});

export type InsertFormula = z.infer<typeof insertFormulaSchema>;
export type Formula = typeof formulas.$inferSelect;

// Numerical formula element schema
export const numericalFormulaElementSchema = z.object({
  left: z.string(),
  operator: z.enum(["+", "-", "*", "/"]),
  rightType: z.enum(["fact", "constant"]),
  right: z.string().optional(),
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
