import { 
  users, type User, type InsertUser,
  type Formula, type InsertFormula,
  salesData, type SalesData,
  facts, type Fact,
  activeMappings,
  type FormulaDefinition
} from "@shared/schema";
import { db } from "./db";
import { eq, and, not, isNull, sql } from "drizzle-orm";

// Helper function to generate SQL from a formula definition
async function generateSqlFromDefinition(
  definition: FormulaDefinition,
  internalName?: string
): Promise<string> {
  try {
    // Default calculation
    let sqlQuery = "SELECT 0 AS result FROM sales_data";
    
    // Different SQL generation based on formula type
    if (definition.type === "numerical" && definition.elements) {
      // Get active facts for replacement
      const activeFactsMappingRows = await db.select().from(activeMappings);
      const activeFactsMapping: Record<string, string> = {};
      
      // Create mapping of internal_name -> fact_id
      activeFactsMappingRows.forEach(mapping => {
        activeFactsMapping[mapping.internal_name] = mapping.fact_id;
      });
      
      // Get all facts for their calculations
      const allFacts = await db.select().from(facts);
      const availableFacts: Record<string, { id: string, calculation: string }> = {};
      
      // Create lookup for fact internal_name -> calculation
      allFacts.forEach(fact => {
        if (fact.internal_name) {
          availableFacts[fact.internal_name] = {
            id: fact.fact_id,
            calculation: fact.calculation || ''
          };
        }
      });
      
      console.log('Active facts mapping:', activeFactsMapping);
      console.log('Available facts:', availableFacts);
      
      // Special handling for avg_price formula
      if (internalName === 'avg_price') {
        console.log('Special handling for average price formula (revenue/units)');
        
        // Check if there's a division operation with revenue/units
        const isAvgPriceFormula = definition.elements.length === 1 && 
                                 definition.elements[0].operator === '/' &&
                                 definition.elements[0].left === 'revenue' && 
                                 definition.elements[0].right === 'units';
        
        if (isAvgPriceFormula) {
          // Find the active revenue fact
          const revenueFactId = activeFactsMapping['revenue'];
          if (revenueFactId) {
            const revenueFact = allFacts.find(f => f.fact_id === revenueFactId);
            if (revenueFact) {
              console.log('Found active revenue calculation:', revenueFact.calculation);
              
              // For average price, we need a special formula to divide sums
              // Detect if revenue calculation is already SUM(revenue)
              if (revenueFact.calculation.includes('SUM(revenue)')) {
                sqlQuery = 'SELECT SUM(revenue) / NULLIF(SUM(units), 0) AS result FROM sales_data';
              } else {
                // Use specialized SQL for avg_price to ensure proper division
                sqlQuery = 'SELECT SUM(revenue * 1) / NULLIF(SUM(units), 0) AS result FROM sales_data';
              }
              
              console.log(`Using specialized SQL for avg_price: ${sqlQuery}`);
              return sqlQuery;
            }
          }
        }
      }
      
      // Track visited facts to avoid circular references
      const visitedFacts = new Set<string>();
      if (internalName) {
        visitedFacts.add(internalName);
      }
      
      // Build the numerical expression
      let expression = '';
      const elements = definition.elements || [];
      
      // Helper function to resolve fact references in calculations
      const resolveFactReference = (factRef: string, side: 'left' | 'right'): string => {
        // If we've already visited this fact, use it directly to avoid circularity
        if (visitedFacts.has(factRef)) {
          return factRef;
        }
        
        // Add to visited facts to prevent future circularity
        visitedFacts.add(factRef);
        
        // Check if this is a reference to an active fact
        const activeFactId = activeFactsMapping[factRef];
        if (activeFactId) {
          // Get the calculation for this fact
          const factCalc = availableFacts[factRef]?.calculation;
          if (factCalc) {
            console.log(`Resolving fact reference: ${factRef} (${factRef}) with calculation: ${factCalc}`);
            
            // If the calculation contains "SUM(...)" pattern
            const sumMatch = factCalc.match(/SUM\((.*?)\)/i);
            if (sumMatch && sumMatch[1]) {
              return sumMatch[1].trim();
            }
            
            // If the calculation contains "AVG(...)" pattern
            const avgMatch = factCalc.match(/AVG\((.*?)\)/i);
            if (avgMatch && avgMatch[1]) {
              return avgMatch[1].trim();
            }
            
            // For multiplier patterns like SUM(column) * constant
            const constMultiplyMatch = factCalc.match(/SUM\((.*?)\)\s*\*\s*(\d+)/i);
            if (constMultiplyMatch) {
              const columnName = constMultiplyMatch[1];
              const multiplier = constMultiplyMatch[2];
              return `(${columnName} * ${multiplier})`;
            }
            
            // For other complex calculations, we need to extract the calculation part
            // from the "SELECT {calculation} AS result FROM sales_data" pattern
            const complexMatch = factCalc.match(/SELECT\s+(.*?)\s+AS\s+result\s+FROM\s+sales_data/i);
            if (complexMatch && complexMatch[1]) {
              const extractedCalc = complexMatch[1].trim();
              // Further process the extracted calculation to resolve any nested fact references
              return extractedCalc;
            }
            
            // Default fallback - use the fact reference as is
            return factRef;
          }
        }
        
        // If no active mapping or calculation, just use the fact reference as is
        const coreFactColumns = ['units', 'revenue', 'cost_per_unit', 'cost_total'];
        if (coreFactColumns.includes(factRef)) {
          return factRef;
        }
        
        // Default fallback
        return factRef;
      };
      
      // Check for special cases (division formulas)
      if (elements.length === 1 && elements[0].operator === '/' && 
          elements[0].rightType === 'fact' && elements[0].right) {
        // Division formula (e.g., revenue / units)
        const leftFact = resolveFactReference(elements[0].left, 'left');
        const rightFact = resolveFactReference(elements[0].right, 'right');
        
        console.log(`Division formula detected: ${leftFact} / ${rightFact}`);
        sqlQuery = `SELECT SUM(${leftFact}) / NULLIF(SUM(${rightFact}), 0) AS result FROM sales_data`;
        return sqlQuery;
      }
      
      // Process each element to build the expression
      elements.forEach((element, index) => {
        if (index === 0) {
          // First element - resolve the left operand
          const resolvedLeft = resolveFactReference(element.left, 'left');
          expression = resolvedLeft;
        } else {
          // Use the result of previous calculations as the left operand
          expression = `(${expression})`;
        }
        
        // Add operator
        expression += ` ${element.operator} `;
        
        // Add right operand
        if (element.rightType === 'fact' && element.right) {
          // Resolve the right fact reference
          const resolvedRight = resolveFactReference(element.right, 'right');
          expression += resolvedRight;
        } else {
          // For constants, use the numeric value
          expression += element.rightValue !== undefined ? element.rightValue.toString() : '0';
        }
      });
      
      // Check if any elements involve core columns that require SUMs
      const containsCoreColumn = elements.some(element => 
        ['units', 'revenue', 'cost_total'].includes(element.left) || 
        (element.rightType === 'fact' && element.right && 
         ['units', 'revenue', 'cost_total'].includes(element.right))
      );
      
      // Generate final SQL based on aggregation and expression
      if (containsCoreColumn || definition.aggregation === 'sum') {
        sqlQuery = `SELECT SUM(${expression}) AS result FROM sales_data`;
      } else {
        sqlQuery = `SELECT ${expression} AS result FROM sales_data`;
      }
    } else if (definition.type === "categorical" && definition.categorical) {
      // Categorical formula (not implemented in this example)
      const categorical = definition.categorical;
      sqlQuery = `SELECT CASE WHEN ${categorical.condition.fact} ${categorical.condition.operator} ${categorical.condition.value} THEN '${categorical.thenValue}' ELSE '${categorical.elseValue}' END AS result FROM sales_data`;
    }
    
    return sqlQuery;
  } catch (error) {
    console.error('Error generating SQL from definition:', error);
    return 'SELECT 0 AS result FROM sales_data';
  }
}

// Storage interface
// Extend InsertFormula to include fact_id
interface ExtendedInsertFormula extends InsertFormula {
  fact_id?: string;
}

export interface IStorage {
  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Formula methods
  getAllFormulas(): Promise<Formula[]>;
  getFormula(id: number): Promise<Formula | undefined>;
  getFormulaByName(name: string): Promise<Formula | undefined>;
  createFormula(formula: ExtendedInsertFormula): Promise<Formula>;
  updateFormula(id: number, formula: Partial<ExtendedInsertFormula>): Promise<Formula | undefined>;
  deleteFormula(id: number): Promise<boolean>;
  
  // Sales data methods
  getAllSalesData(): Promise<SalesData[]>;
  getSalesDataById(id: number): Promise<SalesData | undefined>;
  
  // Fact methods
  getAllActiveFacts(): Promise<any[]>;
  setActiveFact(factId: string): Promise<boolean>;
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
      // Get only non-core facts with formula definitions (user-created formulas)
      const formulaFacts = await db.select().from(facts).where(
        and(
          eq(facts.is_core, false),
          not(isNull(facts.formula_definition))
        )
      );
      
      // Get facts that have fact_id starting with an index followed by "_edited_"
      // This pattern identifies user-edited formulas
      const editedFacts = await db.select().from(facts).where(
        sql`${facts.fact_id} LIKE '%\_edited\_%'`
      );
      
      // Combine results, avoiding duplicates
      const allFormulaCandidates = [...formulaFacts];
      
      // Add edited facts that weren't already included
      for (const editedFact of editedFacts) {
        if (!allFormulaCandidates.some(f => f.fact_id === editedFact.fact_id)) {
          allFormulaCandidates.push(editedFact);
        }
      }
      
      // IMPORTANT: Filter out any core facts that might have been included
      const userFormulas = allFormulaCandidates.filter(fact => !fact.is_core);
      
      // Log the found formula facts for debugging
      console.log(`Found ${userFormulas.length} user formulas:`, 
        userFormulas.map(f => `${f.fact_id} (${f.internal_name})`));
      
      // Convert to Formula interface for UI compatibility
      return userFormulas.map(fact => this.factToFormula(fact));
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
  
  async createFormula(insertFormula: ExtendedInsertFormula): Promise<Formula> {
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
  
  async updateFormula(id: number, formula: Partial<ExtendedInsertFormula>): Promise<Formula | undefined> {
    try {
      console.log(`PUT /api/formulas/${id} request body:`, JSON.stringify(formula));
      
      // Find the non-core fact that corresponds to this formula
      const [fact] = await db.select().from(facts).where(
        and(
          eq(facts.id_index, id),
          eq(facts.is_core, false),
          not(isNull(facts.formula_definition))
        )
      );
      
      if (!fact) {
        console.log(`No non-core fact found for formula ID ${id}`);
        
        // If no matching non-core fact is found AND a fact_id is provided in the formula,
        // check if it's a non-core fact before attempting to update it
        if (formula.fact_id) {
          const [factByFactId] = await db.select().from(facts).where(
            eq(facts.fact_id, formula.fact_id)
          );
          
          if (factByFactId && !factByFactId.is_core) {
            console.log(`Found non-core fact by fact_id ${formula.fact_id}`);
            
            // Create update data for the non-core fact
            const directUpdateData: Partial<Fact> = {
              updated_at: new Date()
            };
            
            if (formula.name) {
              directUpdateData.user_friendly_name = formula.name;
            }
            
            if (formula.definition) {
              directUpdateData.formula_definition = formula.definition;
            }
            
            if (formula.type) {
              directUpdateData.formula_type = formula.type;
            }
            
            if (formula.aggregation) {
              directUpdateData.aggregation = formula.aggregation;
            }
            
            // Generate calculation SQL based on formula definition
            if (formula.definition) {
              try {
                directUpdateData.calculation = await generateSqlFromDefinition(
                  formula.definition as FormulaDefinition,
                  factByFactId.internal_name
                );
                console.log(`Generated SQL for ${factByFactId.fact_id}:`, directUpdateData.calculation);
              } catch (sqlError) {
                console.error('Error generating SQL for formula update:', sqlError);
                directUpdateData.calculation = 'SELECT 0 AS result FROM sales_data';
              }
            }
            
            // Update the non-core fact
            const [directUpdatedFact] = await db
              .update(facts)
              .set(directUpdateData)
              .where(eq(facts.fact_id, factByFactId.fact_id))
              .returning();
            
            return this.factToFormula(directUpdatedFact);
          } else if (factByFactId && factByFactId.is_core) {
            console.log(`WARNING: Attempted to update core fact ${factByFactId.fact_id}. Creating edited version instead.`);
            
            // Instead of updating the core fact, create a new edited version
            const nextIndex = await this.getNextFactIdIndex();
            const newFactId = `${nextIndex}_edited_${factByFactId.internal_name}`;
            
            // Create new fact data based on the core fact and the update
            const newFactData: Partial<Fact> = {
              fact_id: newFactId,
              id_index: nextIndex,
              internal_name: factByFactId.internal_name,
              user_friendly_name: formula.name || factByFactId.user_friendly_name,
              is_core: false,
              created_at: new Date(),
              updated_at: new Date(),
              formula_definition: formula.definition || factByFactId.formula_definition,
              formula_type: formula.type || factByFactId.formula_type,
              aggregation: formula.aggregation || factByFactId.aggregation
            };
            
            // Generate calculation SQL for the new fact
            if (formula.definition) {
              try {
                newFactData.calculation = await generateSqlFromDefinition(
                  formula.definition as FormulaDefinition,
                  factByFactId.internal_name
                );
                console.log(`Generated SQL for new fact ${newFactId}:`, newFactData.calculation);
              } catch (sqlError) {
                console.error('Error generating SQL for new fact:', sqlError);
                newFactData.calculation = 'SELECT 0 AS result FROM sales_data';
              }
            } else {
              newFactData.calculation = factByFactId.calculation;
            }
            
            // Insert the new edited fact
            const [newFact] = await db
              .insert(facts)
              .values(newFactData as Fact)
              .returning();
            
            // Set the new fact as active
            await this.setActiveFact(newFact.fact_id);
            
            return this.factToFormula(newFact);
          }
        }
        
        console.log(`No matching fact found for update. Formula data:`, JSON.stringify(formula));
        return undefined; // No matching fact found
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
        
        // Generate calculation SQL based on formula definition
        try {
          // Generate SQL for the updated formula definition
          updateData.calculation = await generateSqlFromDefinition(
            formula.definition as FormulaDefinition,
            fact.internal_name
          );
          console.log(`Generated SQL for ${fact.fact_id}:`, updateData.calculation);
        } catch (sqlError) {
          console.error('Error generating SQL for formula update:', sqlError);
          // Use default calculation if generation fails
          updateData.calculation = 'SELECT 0 AS result FROM sales_data';
        }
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
    // Ensure the formula definition is properly parsed if it's stored as a string
    let definition: FormulaDefinition;
    
    try {
      if (fact.formula_definition) {
        // Check if the definition is already an object or a string that needs parsing
        if (typeof fact.formula_definition === 'string') {
          definition = JSON.parse(fact.formula_definition);
        } else {
          definition = fact.formula_definition as FormulaDefinition;
        }
        
        // Add additional validation to ensure the structure is correct
        if (!definition.type) {
          definition.type = 'numerical';
        }
        
        // If numerical formula has no elements, try to extract from calculation
        if (definition.type === 'numerical') {
          if (!definition.elements || definition.elements.length === 0) {
            // If we have a calculation but no elements, generate a default element
            if (fact.calculation) {
              // Try to parse the calculation to extract elements
              let defaultElement = null;
              
              // Check common patterns in the calculation
              if (fact.calculation.includes('SUM(units - ')) {
                // Handle units - constant pattern
                const match = fact.calculation.match(/SUM\(units - (\d+)\)/);
                if (match && match[1]) {
                  defaultElement = {
                    left: 'units',
                    operator: '-' as const,
                    rightType: 'constant' as const,
                    rightValue: parseInt(match[1])
                  };
                }
              } else if (fact.calculation.includes('SUM(revenue / NULLIF(SUM(units)')) {
                // Handle revenue / units pattern
                defaultElement = {
                  left: 'revenue',
                  operator: '/' as const,
                  rightType: 'fact' as const, 
                  right: 'units'
                };
              } else if (fact.calculation.includes('SELECT SUM(')) {
                // Handle SQL SELECT queries
                const match = fact.calculation.match(/SELECT SUM\(([a-zA-Z_]+) - (\d+)\)/);
                if (match && match[1] && match[2]) {
                  defaultElement = {
                    left: match[1],
                    operator: '-' as const,
                    rightType: 'constant' as const,
                    rightValue: parseInt(match[2])
                  };
                } else {
                  // Try to extract just the fact name
                  const simpleMatch = fact.calculation.match(/SELECT SUM\(([a-zA-Z_]+)\)/);
                  if (simpleMatch && simpleMatch[1]) {
                    defaultElement = {
                      left: simpleMatch[1],
                      operator: '*' as const,
                      rightType: 'constant' as const,
                      rightValue: 1
                    };
                  }
                }
              } else if (fact.calculation.includes('SUM(')) {
                // Extract the fact name from SUM(...) expression
                const match = fact.calculation.match(/SUM\(([a-zA-Z_]+)\)/);
                if (match && match[1]) {
                  defaultElement = {
                    left: match[1],
                    operator: '*' as const,
                    rightType: 'constant' as const,
                    rightValue: 1
                  };
                }
              }
              
              // If we managed to extract an element, use it
              if (defaultElement) {
                definition.elements = [defaultElement];
                console.log(`Extracted element from calculation for ${fact.fact_id}:`, defaultElement);
              } else {
                definition.elements = [];
                console.log(`Could not extract elements from calculation for ${fact.fact_id}: ${fact.calculation}`);
              }
            } else {
              definition.elements = [];
            }
          }
        }
        
        console.log(`Parsed formula definition for ${fact.fact_id}:`, JSON.stringify(definition));
      } else {
        // If there's no definition but there is a calculation, try to create one
        if (fact.calculation) {
          definition = {
            type: 'numerical',
            elements: [],
            aggregation: 'sum'
          };
          
          // Try to parse the calculation to extract elements
          let defaultElement = null;
          
          // Check common patterns in the calculation
          if (fact.calculation.includes('SUM(units - ')) {
            // Handle units - constant pattern
            const match = fact.calculation.match(/SUM\(units - (\d+)\)/);
            if (match && match[1]) {
              defaultElement = {
                left: 'units',
                operator: '-' as const,
                rightType: 'constant' as const,
                rightValue: parseInt(match[1])
              };
            }
          } else if (fact.calculation.includes('SUM(revenue / NULLIF(SUM(units)')) {
            // Handle revenue / units pattern
            defaultElement = {
              left: 'revenue',
              operator: '/' as const,
              rightType: 'fact' as const, 
              right: 'units'
            };
          } else if (fact.calculation.includes('SELECT SUM(')) {
            // Handle SQL SELECT queries
            const match = fact.calculation.match(/SELECT SUM\(([a-zA-Z_]+) - (\d+)\)/);
            if (match && match[1] && match[2]) {
              defaultElement = {
                left: match[1],
                operator: '-' as const,
                rightType: 'constant' as const,
                rightValue: parseInt(match[2])
              };
            } else {
              // Try to extract just the fact name
              const simpleMatch = fact.calculation.match(/SELECT SUM\(([a-zA-Z_]+)\)/);
              if (simpleMatch && simpleMatch[1]) {
                defaultElement = {
                  left: simpleMatch[1],
                  operator: '*' as const,
                  rightType: 'constant' as const,
                  rightValue: 1
                };
              }
            }
          }
          
          // If we managed to extract an element, use it
          if (defaultElement) {
            definition.elements = [defaultElement];
            console.log(`Created elements from calculation for ${fact.fact_id}:`, defaultElement);
          }
          
          console.log(`Created definition from calculation for ${fact.fact_id}`);
        } else {
          // Default definition if nothing exists
          definition = {
            type: 'numerical',
            elements: [],
            aggregation: 'sum'
          };
          console.log(`Created default formula definition for ${fact.fact_id}`);
        }
      }
    } catch (error) {
      console.error(`Error parsing formula definition for ${fact.fact_id}:`, error);
      // Create a minimal valid definition
      definition = {
        type: 'numerical',
        elements: [],
        aggregation: 'sum'
      };
    }
    
    return {
      id: fact.id_index,
      fact_id: fact.fact_id,
      name: fact.user_friendly_name, // Use user_friendly_name for display
      internal_name: fact.internal_name, // Keep internal_name for reference
      type: fact.formula_type || 'numerical',
      definition: definition,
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
  
  // Get the next available fact ID index
  private async getNextFactIdIndex(): Promise<number> {
    // Get the highest id_index from facts table
    const [result] = await db
      .select({ max: sql<number>`MAX(id_index)` })
      .from(facts);
    
    const maxId = result?.max || 0;
    return maxId + 1;
  }
  
  // Set a fact as active and all others with the same internal_name as inactive
  async setActiveFact(factId: string): Promise<boolean> {
    try {
      // First get the fact to find its internal_name
      const [fact] = await db.select().from(facts).where(eq(facts.fact_id, factId));
      
      if (!fact) {
        console.error(`Cannot set fact ${factId} as active - fact not found`);
        return false;
      }
      
      // Begin transaction
      await db.transaction(async (tx) => {
        // First, set all facts with this internal_name to inactive
        await tx
          .update(facts)
          .set({ is_active: false })
          .where(eq(facts.internal_name, fact.internal_name));
        
        // Then set the target fact to active
        await tx
          .update(facts)
          .set({ is_active: true })
          .where(eq(facts.fact_id, factId));
        
        // Update active_mappings table
        const [existingMapping] = await tx
          .select()
          .from(activeMappings)
          .where(eq(activeMappings.internal_name, fact.internal_name));
        
        if (existingMapping) {
          // Update existing mapping
          await tx
            .update(activeMappings)
            .set({ fact_id: factId })
            .where(eq(activeMappings.internal_name, fact.internal_name));
        } else {
          // Create new mapping
          await tx
            .insert(activeMappings)
            .values({
              internal_name: fact.internal_name,
              fact_id: factId,
              mapped_by: 'system', // Default system user
              mapped_at: new Date()
            });
        }
      });
      
      console.log(`Successfully set ${factId} (${fact.internal_name}) as active`);
      return true;
    } catch (error) {
      console.error('Error setting active fact:', error);
      return false;
    }
  }
}

export const storage = new DatabaseStorage();