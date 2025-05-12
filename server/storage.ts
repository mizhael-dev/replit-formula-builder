import { 
  users, type User, type InsertUser,
  formulas, type Formula, type InsertFormula,
  salesData, type SalesData,
  facts, type Fact
} from "@shared/schema";
import { db } from "./db";
import { eq } from "drizzle-orm";

// Storage interface
export interface IStorage {
  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Formula methods
  getAllFormulas(): Promise<Formula[]>;
  getFormula(id: number): Promise<Formula | undefined>;
  getFormulaByName(name: string): Promise<Formula | undefined>;
  createFormula(formula: InsertFormula): Promise<Formula>;
  updateFormula(id: number, formula: Partial<InsertFormula>): Promise<Formula | undefined>;
  deleteFormula(id: number): Promise<boolean>;
  
  // Sales data methods
  getAllSalesData(): Promise<SalesData[]>;
  getSalesDataById(id: number): Promise<SalesData | undefined>;
  
  // Fact methods
  getAllActiveFacts(): Promise<any[]>;
}

// Database storage implementation
export class DatabaseStorage implements IStorage {
  // User methods
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }
  
  // Formula methods
  async getAllFormulas(): Promise<Formula[]> {
    try {
      return await db.select().from(formulas);
    } catch (error) {
      console.error('Error in getAllFormulas:', error);
      return [];
    }
  }
  
  async getFormula(id: number): Promise<Formula | undefined> {
    const [formula] = await db.select().from(formulas).where(eq(formulas.formula_id, id));
    return formula;
  }
  
  async getFormulaByName(name: string): Promise<Formula | undefined> {
    const [formula] = await db.select().from(formulas).where(eq(formulas.name, name));
    return formula;
  }
  
  async createFormula(insertFormula: InsertFormula): Promise<Formula> {
    const [formula] = await db.insert(formulas).values(insertFormula).returning();
    return formula;
  }
  
  async updateFormula(id: number, formula: Partial<InsertFormula>): Promise<Formula | undefined> {
    const [updatedFormula] = await db
      .update(formulas)
      .set(formula)
      .where(eq(formulas.formula_id, id))
      .returning();
    return updatedFormula;
  }
  
  async deleteFormula(id: number): Promise<boolean> {
    const result = await db.delete(formulas).where(eq(formulas.formula_id, id)).returning();
    return result.length > 0;
  }
  
  // Sales data methods
  async getAllSalesData(): Promise<SalesData[]> {
    return await db.select().from(salesData).orderBy(salesData.id);
  }

  async getSalesDataById(id: number): Promise<SalesData | undefined> {
    const [data] = await db.select().from(salesData).where(eq(salesData.id, id));
    return data;
  }

  // Get all active facts
  async getAllActiveFacts(): Promise<any[]> {
    // Get all facts that are active
    return await db
      .select()
      .from(facts)
      .where(eq(facts.is_active, true));
  }
}

export const storage = new DatabaseStorage();