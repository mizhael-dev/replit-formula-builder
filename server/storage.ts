import { 
  users, type User, type InsertUser,
  type Formula, type InsertFormula,
  salesData, type SalesData,
  facts, type Fact
} from "@shared/schema";
import { db } from "./db";
import { eq, and, not, isNull, sql } from "drizzle-orm";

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
  
  // Formula methods using facts table with formula fields
  async getAllFormulas(): Promise<Formula[]> {
    try {
      // Get all non-core facts with formula definitions
      const formulaFacts = await db.select().from(facts).where(
        and(
          eq(facts.is_core, false),
          not(isNull(facts.formula_definition))
        )
      );
      
      // Log the found formula facts for debugging
      console.log(`Found ${formulaFacts.length} formula facts:`, 
        formulaFacts.map(f => `${f.fact_id} (${f.internal_name})`));
      
      // Convert to Formula interface for UI compatibility
      return formulaFacts.map(fact => this.factToFormula(fact));
    } catch (error) {
      console.error('Error in getAllFormulas:', error);
      return [];
    }
  }
  
  async getFormula(id: number): Promise<Formula | undefined> {
    try {
      const [fact] = await db.select().from(facts).where(
        and(
          eq(facts.id_index, id),
          eq(facts.is_core, false),
          not(isNull(facts.formula_definition))
        )
      );
      
      return fact ? this.factToFormula(fact) : undefined;
    } catch (error) {
      console.error(`Error in getFormula(${id}):`, error);
      return undefined;
    }
  }
  
  async getFormulaByName(name: string): Promise<Formula | undefined> {
    try {
      const [fact] = await db.select().from(facts).where(
        and(
          eq(facts.internal_name, name),
          eq(facts.is_core, false),
          not(isNull(facts.formula_definition))
        )
      );
      
      return fact ? this.factToFormula(fact) : undefined;
    } catch (error) {
      console.error(`Error in getFormulaByName(${name}):`, error);
      return undefined;
    }
  }
  
  async createFormula(insertFormula: InsertFormula): Promise<Formula> {
    try {
      // This method should not create a separate formula entry anymore
      // We'll only modify the existing fact or create a new fact with formula data
      
      // Determine the internal name - we need to be consistent here
      // First, check if the request already has an internal_name field (from the UI)
      // If not, fall back to normalizing the display name
      const baseInternalName = (insertFormula as any).internal_name || 
                               insertFormula.name.toLowerCase().replace(/\s+/g, '_');
                               
      console.log(`Creating formula with internal_name: ${baseInternalName}, display name: ${insertFormula.name}`);
      
      // First check if we have a fact with this ID from the UI
      const [existingFactById] = await db.select().from(facts)
        .where(eq(facts.fact_id, `1_edited_${baseInternalName}`));
      
      if (existingFactById) {
        console.log(`Found existing fact by ID: ${existingFactById.fact_id}`);
        // Update the existing fact
        const [updatedFact] = await db.update(facts)
          .set({
            user_friendly_name: insertFormula.name,
            formula_definition: insertFormula.definition,
            formula_type: insertFormula.type,
            aggregation: insertFormula.aggregation,
            updated_at: new Date()
          })
          .where(eq(facts.fact_id, existingFactById.fact_id))
          .returning();
        
        return this.factToFormula(updatedFact);
      }
      
      // If we don't find by ID, look by internal_name
      const [existingFactByName] = await db.select().from(facts)
        .where(eq(facts.internal_name, baseInternalName));
      
      if (existingFactByName) {
        console.log(`Found existing fact by internal_name: ${existingFactByName.fact_id}`);
        // Update the existing fact
        const [updatedFact] = await db.update(facts)
          .set({
            user_friendly_name: insertFormula.name,
            formula_definition: insertFormula.definition,
            formula_type: insertFormula.type,
            aggregation: insertFormula.aggregation,
            updated_at: new Date()
          })
          .where(eq(facts.fact_id, existingFactByName.fact_id))
          .returning();
        
        return this.factToFormula(updatedFact);
      }
      
      // If no fact exists, create a new one
      const idIndex = await this.getNextFormulaIdIndex();
      const factId = `${idIndex}_edited_${baseInternalName}`;
      
      console.log(`No existing fact found, creating new fact: ${factId}`);
      
      // Generate SQL for the formula definition
      let calculation = "";
      try {
        // The SQL generation will be done when updating the fact, so we'll just use a placeholder here
        calculation = "Generated at runtime";
      } catch (error) {
        console.error('Error generating SQL for formula:', error);
        calculation = "Error generating SQL";
      }
      
      const factData = {
        fact_id: factId,
        id_index: idIndex,
        internal_name: baseInternalName,
        user_friendly_name: insertFormula.name,
        calculation: calculation,
        is_core: false,
        is_active: true, // New formulas are active by default
        formula_definition: insertFormula.definition,
        formula_type: insertFormula.type,
        aggregation: insertFormula.aggregation,
        created_at: new Date(),
        updated_at: new Date()
      };
      
      // Insert as fact
      const [insertedFact] = await db.insert(facts).values(factData).returning();
      
      // Log what we created to help with debugging
      console.log(`Created new fact: ${factId} with internal_name: ${baseInternalName}`);
      
      return this.factToFormula(insertedFact);
    } catch (error) {
      console.error('Error in createFormula:', error);
      throw error;
    }
  }
  
  async updateFormula(id: number, formula: Partial<InsertFormula>): Promise<Formula | undefined> {
    try {
      // Find the fact that corresponds to this formula
      const [fact] = await db.select().from(facts).where(
        and(
          eq(facts.id_index, id),
          eq(facts.is_core, false),
          not(isNull(facts.formula_definition))
        )
      );
      
      if (!fact) {
        return undefined;
      }
      
      // Prepare the update data
      const updateData: Partial<Fact> = {
        updated_at: new Date()
      };
      
      if (formula.name) {
        // Only update user_friendly_name, preserve internal_name
        updateData.user_friendly_name = formula.name;
      }
      
      // We should not allow changing internal_name for existing facts as it breaks referential integrity
      // The internal_name is an identity attribute and should remain fixed after creation
      // This prevents formulas from getting "tangled" with wrong names
      
      if (formula.definition) {
        updateData.formula_definition = formula.definition;
      }
      
      if (formula.type) {
        updateData.formula_type = formula.type;
      }
      
      if (formula.aggregation) {
        updateData.aggregation = formula.aggregation;
      }
      
      // Update the fact
      const [updatedFact] = await db
        .update(facts)
        .set(updateData)
        .where(eq(facts.fact_id, fact.fact_id))
        .returning();
      
      return this.factToFormula(updatedFact);
    } catch (error) {
      console.error(`Error in updateFormula(${id}):`, error);
      return undefined;
    }
  }
  
  async deleteFormula(id: number): Promise<boolean> {
    try {
      // Find the fact that corresponds to this formula
      const [fact] = await db.select().from(facts).where(
        and(
          eq(facts.id_index, id),
          eq(facts.is_core, false),
          not(isNull(facts.formula_definition))
        )
      );
      
      if (!fact) {
        return false;
      }
      
      // Delete the fact
      const result = await db.delete(facts).where(eq(facts.fact_id, fact.fact_id)).returning();
      return result.length > 0;
    } catch (error) {
      console.error(`Error in deleteFormula(${id}):`, error);
      return false;
    }
  }
  
  // Helper methods for formula/fact conversion
  private factToFormula(fact: Fact): Formula {
    return {
      id: fact.id_index,
      fact_id: fact.fact_id,
      name: fact.user_friendly_name, // Use user_friendly_name for display
      internal_name: fact.internal_name, // Keep internal_name for reference
      type: fact.formula_type || 'numerical',
      definition: fact.formula_definition as any,
      aggregation: fact.aggregation || 'sum',
      created_at: fact.created_at.getTime().toString(),
      updated_at: fact.updated_at.getTime().toString()
    };
  }
  
  private async getNextFormulaIdIndex(): Promise<number> {
    // Find the highest formula id_index
    const result = await db.execute(sql`
      SELECT MAX(id_index) as max_id
      FROM facts
      WHERE is_core = false AND formula_definition IS NOT NULL
    `);
    
    const maxId = result.rows[0]?.max_id as number || 0;
    return maxId + 1;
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