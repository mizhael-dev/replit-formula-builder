import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { db } from "./db";
import { initializeDatabase } from "./db";
import { 
  insertFormulaSchema, 
  FormulaDefinition, 
  NumericalFormulaElement,
  CategoricalFormula
} from "@shared/schema";
import { z } from "zod";
import { sql } from "drizzle-orm";
import { factsRouter } from "./routes/facts";

// Initialize database with sample data
initializeDatabase().catch(console.error);

export async function registerRoutes(app: Express): Promise<Server> {
  // API routes
  const apiRouter = app.route('/api');
  
  // Register facts router
  app.use('/api/facts', factsRouter);
  
  // Get all formulas
  app.get('/api/formulas', async (_req: Request, res: Response) => {
    try {
      const formulas = await storage.getAllFormulas();
      res.json(formulas);
    } catch (error) {
      console.error('Error fetching formulas:', error);
      res.status(500).json({ message: 'Failed to fetch formulas' });
    }
  });
  
  // Get formula by ID
  app.get('/api/formulas/:id', async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: 'Invalid formula ID' });
      }
      
      const formula = await storage.getFormula(id);
      if (!formula) {
        return res.status(404).json({ message: 'Formula not found' });
      }
      
      res.json(formula);
    } catch (error) {
      console.error('Error fetching formula:', error);
      res.status(500).json({ message: 'Failed to fetch formula' });
    }
  });
  
  // Create formula
  app.post('/api/formulas', async (req: Request, res: Response) => {
    try {
      // Log the incoming request
      console.log('POST /api/formulas request body:', JSON.stringify(req.body));
      
      // Validate request body
      const formulaData = insertFormulaSchema.parse(req.body);
      
      // Check if formula with the same name exists
      const existingFormula = await storage.getFormulaByName(formulaData.name);
      if (existingFormula) {
        return res.status(409).json({ message: 'Formula with this name already exists' });
      }
      
      // Ensure timestamps are strings
      const safeFormulaData = {
        ...formulaData,
        created_at: typeof formulaData.created_at === 'number' 
          ? String(formulaData.created_at) 
          : formulaData.created_at,
        updated_at: typeof formulaData.updated_at === 'number' 
          ? String(formulaData.updated_at) 
          : formulaData.updated_at
      };
      
      console.log('Creating formula with data:', JSON.stringify(safeFormulaData, null, 2));
      
      // Create formula
      const formula = await storage.createFormula(safeFormulaData);
      
      res.status(201).json(formula);
    } catch (error) {
      if (error instanceof z.ZodError) {
        console.error('Validation error:', error.errors);
        return res.status(400).json({ message: 'Invalid formula data', errors: error.errors });
      }
      console.error('Error creating formula:', error);
      res.status(500).json({ message: 'Failed to create formula' });
    }
  });
  
  // Update formula
  app.put('/api/formulas/:id', async (req: Request, res: Response) => {
    try {
      // Log the incoming request
      console.log(`PUT /api/formulas/${req.params.id} request body:`, JSON.stringify(req.body));
      
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: 'Invalid formula ID' });
      }
      
      // Check if formula exists
      const existingFormula = await storage.getFormula(id);
      if (!existingFormula) {
        return res.status(404).json({ message: 'Formula not found' });
      }
      
      // Validate request body
      const formulaData = insertFormulaSchema.partial().parse(req.body);
      
      // If name is changing, check if it's unique
      if (formulaData.name && formulaData.name !== existingFormula.name) {
        const formulaWithSameName = await storage.getFormulaByName(formulaData.name);
        if (formulaWithSameName) {
          return res.status(409).json({ message: 'Formula with this name already exists' });
        }
      }
      
      // Ensure timestamps are strings
      const safeFormulaData = {
        ...formulaData,
        updated_at: typeof formulaData.updated_at === 'number' 
          ? String(formulaData.updated_at) 
          : (formulaData.updated_at || String(Date.now()))
      };
      
      // Only include created_at if it exists in the input
      if (formulaData.created_at) {
        safeFormulaData.created_at = typeof formulaData.created_at === 'number'
          ? String(formulaData.created_at)
          : formulaData.created_at;
      }
      
      console.log('Updating formula with data:', JSON.stringify(safeFormulaData, null, 2));
      
      // Update formula
      const updatedFormula = await storage.updateFormula(id, safeFormulaData);
      
      res.json(updatedFormula);
    } catch (error) {
      if (error instanceof z.ZodError) {
        console.error('Validation error:', error.errors);
        return res.status(400).json({ message: 'Invalid formula data', errors: error.errors });
      }
      console.error('Error updating formula:', error);
      res.status(500).json({ message: 'Failed to update formula' });
    }
  });
  
  // Delete formula
  app.delete('/api/formulas/:id', async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: 'Invalid formula ID' });
      }
      
      // Check if formula exists
      const existingFormula = await storage.getFormula(id);
      if (!existingFormula) {
        return res.status(404).json({ message: 'Formula not found' });
      }
      
      // Delete formula
      await storage.deleteFormula(id);
      
      res.status(204).end();
    } catch (error) {
      console.error('Error deleting formula:', error);
      res.status(500).json({ message: 'Failed to delete formula' });
    }
  });
  
  // Generate SQL for a formula
  app.post('/api/generate-sql', async (req: Request, res: Response) => {
    try {
      // Validate request body
      const { definition } = req.body;
      if (!definition) {
        return res.status(400).json({ message: 'Formula definition is required' });
      }
      
      // Generate SQL
      const sql = generateSqlFromDefinition(definition);
      
      res.json({ sql });
    } catch (error) {
      console.error('Error generating SQL:', error);
      res.status(500).json({ message: 'Failed to generate SQL' });
    }
  });
  
  // Generate Scala code for a formula
  app.post('/api/generate-scala', async (req: Request, res: Response) => {
    try {
      // Validate request body
      const { definition, name } = req.body;
      if (!definition) {
        return res.status(400).json({ message: 'Formula definition is required' });
      }
      
      // Generate SQL first
      const sqlQuery = await generateSqlFromDefinition(definition);
      
      // Generate Scala code
      const scalaCode = await generateScalaCode(sqlQuery, name || 'formula');
      
      res.json({ scalaCode });
    } catch (error) {
      console.error('Error generating Scala code:', error);
      res.status(500).json({ message: 'Failed to generate Scala code' });
    }
  });
  
  // Test formula by executing SQL
  app.post('/api/test-formula', async (req: Request, res: Response) => {
    try {
      // Validate request body
      const { definition, name } = req.body;
      if (!definition) {
        return res.status(400).json({ message: 'Formula definition is required' });
      }
      
      let results = [];
      let sqlQuery = '';
      
      // Special handling for simple avg_price formula (revenue / units)
      if (definition.type === 'numerical' && 
          definition.elements?.length === 1 && 
          definition.elements[0].left === 'revenue' && 
          definition.elements[0].operator === '/' && 
          definition.elements[0].rightType === 'fact' &&
          definition.elements[0].right === 'units') {
        
        // Get all active mappings to see if any facts have been modified
        const activeMappingsResult = await db.execute(sql`
          SELECT f.internal_name, am.fact_id, f.calculation 
          FROM active_mappings am
          JOIN facts f ON am.fact_id = f.id
        `);
        
        // Create a mapping of internal name to active fact details
        const activeFactsMap: Record<string, { factId: string, calculation: string }> = {};
        for (const mapping of activeMappingsResult.rows) {
          const internalName = mapping.internal_name as string;
          const factId = mapping.fact_id as string;
          const calculation = mapping.calculation as string;
          activeFactsMap[internalName] = { factId, calculation };
        }
        
        console.log('Active facts details:', activeFactsMap);
        
        // Set defaults
        let useZero = false;
        let revenueMultiplier = 1;
        let unitsMultiplier = 1;
        
        // Check if revenue has a special active mapping with a multiplier
        if (activeFactsMap['revenue'] && activeFactsMap['revenue'].calculation.includes('*')) {
          const calculation = activeFactsMap['revenue'].calculation;
          console.log(`Found active revenue calculation: ${calculation}`);
          
          // Extract the multiplier from "SELECT revenue * X as result FROM sales_data"
          const match = calculation.match(/\*\s*(\d+\.?\d*|\.\d+)/);
          if (match && match[1]) {
            revenueMultiplier = parseFloat(match[1]);
            console.log(`Revenue multiplier: ${revenueMultiplier}`);
            
            if (revenueMultiplier === 0) {
              useZero = true; // Any division with 0 numerator is 0
            }
          }
        }
        
        // Check if units has a special active mapping with a multiplier
        if (activeFactsMap['units'] && activeFactsMap['units'].calculation.includes('*')) {
          const calculation = activeFactsMap['units'].calculation;
          console.log(`Found active units calculation: ${calculation}`);
          
          // Extract the multiplier from "SELECT units * X as result FROM sales_data"
          const match = calculation.match(/\*\s*(\d+\.?\d*|\.\d+)/);
          if (match && match[1]) {
            unitsMultiplier = parseFloat(match[1]);
            console.log(`Units multiplier: ${unitsMultiplier}`);
            
            if (unitsMultiplier === 0) {
              // Division by zero will be handled by NULLIF in the SQL
              console.log('Warning: Units multiplier is 0, which would cause division by zero');
            }
          }
        }
        
        let simpleSql;
        if (useZero) {
          // If revenue * 0, the result is always 0
          simpleSql = `SELECT 0 AS result`;
          results = [{ result: 0 }];
        } else {
          // Apply the appropriate multipliers to each side of the division
          simpleSql = `SELECT SUM(revenue * ${revenueMultiplier}) / NULLIF(SUM(units * ${unitsMultiplier}), 0) AS result FROM sales_data`;
          results = await executeRawSql(simpleSql);
        }
        
        console.log('Using specialized average price SQL:', simpleSql);
        sqlQuery = simpleSql;
      } else {
        // For other formulas, generate SQL and execute 
        sqlQuery = await generateSqlFromDefinition(definition);
        results = await executeRawSql(sqlQuery);
      }
      
      // Get drill-down details
      const drillDownDetails = await getDrillDownData(definition);
      
      // Generate Scala code
      const scalaCode = await generateScalaCode(sqlQuery, name || 'formula');
      
      res.json({
        results,
        sqlQuery,
        scalaCode,
        drillDownDetails
      });
    } catch (error) {
      console.error('Error testing formula:', error);
      res.status(500).json({ message: 'Failed to test formula' });
    }
  });
  
  // Get all sales data (for drill-down)
  app.get('/api/sales-data', async (_req: Request, res: Response) => {
    try {
      const salesData = await storage.getAllSalesData();
      res.json(salesData);
    } catch (error) {
      console.error('Error fetching sales data:', error);
      res.status(500).json({ message: 'Failed to fetch sales data' });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

// Helper function to generate SQL from formula definition
async function generateSqlFromDefinition(definition: FormulaDefinition): Promise<string> {
  try {
    const { type, elements, categorical, aggregation } = definition;
    
    // Get all active facts to resolve references
    const factsResult = await storage.getAllActiveFacts();
    const activeFacts = factsResult || [];
    
    // Create a mapping of internal name to active fact ID
    const activeFactMap = new Map<string, string>();
    activeFacts.forEach(fact => {
      activeFactMap.set(fact.internal_name, fact.id);
    });
    
    if (type === 'numerical' && elements && elements.length > 0) {
      // Generate numerical formula SQL with active fact references
      return generateNumericalSql(elements, aggregation, activeFactMap);
    } else if (type === 'categorical' && categorical) {
      // Generate categorical formula SQL with active fact references
      return generateCategoricalSql(categorical, aggregation, activeFactMap);
    } else {
      throw new Error('Invalid formula definition');
    }
  } catch (error) {
    console.error('Error generating SQL:', error);
    throw error;
  }
}

// Generate SQL for numerical formula
function generateNumericalSql(
  elements: NumericalFormulaElement[], 
  aggregation: string,
  activeFactMap?: Map<string, string>
): string {
  try {
    // Build the expression from elements
    let expression = '';
    
    elements.forEach((element, index) => {
      if (index === 0) {
        // First element
        // Use leftFactId if specified, or lookup the active fact ID for this internal name
        const factRef = (element as any).leftFactId || 
          (activeFactMap && element.left && activeFactMap.get(element.left)) || 
          element.left;
        expression = factRef;
      } else {
        // Use the result of previous calculations as the left operand
        expression = `(${expression})`;
      }
      
      // Add operator
      expression += ` ${element.operator} `;
      
      // Add right operand
      if (element.rightType === 'fact') {
        // Use rightFactId if specified, or lookup the active fact ID for this internal name
        const factRef = (element as any).rightFactId || 
          (activeFactMap && element.right && activeFactMap.get(element.right)) || 
          element.right;
        expression += factRef;
      } else {
        // For constants, use the numeric value
        expression += element.rightValue ? element.rightValue.toString() : '0';
      }
    });
    
    // Apply aggregation
    let aggregationFunction = '';
    if (aggregation === 'sum') {
      aggregationFunction = 'SUM';
    } else if (aggregation === 'weightedAverage') {
      // For weighted average, we'll use SUM(expr * units) / SUM(units)
      return `SELECT SUM((${expression}) * units) / SUM(units) AS result FROM sales_data`;
    }
    
    // Special case: handle division formulas (like avg_price = revenue / units) separately
    // to avoid aggregation nesting issues
    if (elements.length === 1 && elements[0].operator === '/' && elements[0].rightType === 'fact') {
      const leftCol = elements[0].left;
      const rightCol = elements[0].right;
      
      // If the formula is specifically for average price (revenue/units)
      if ((leftCol === 'revenue' || (leftCol && leftCol.includes('revenue'))) && 
          (rightCol === 'units' || (rightCol && rightCol.includes('units')))) {
        // For average price, directly use the columns with special handling
        return `SELECT SUM(CASE WHEN revenue IS NULL THEN 0 ELSE revenue END) / 
                NULLIF(SUM(CASE WHEN units IS NULL THEN 0 ELSE units END), 0) AS result 
                FROM sales_data`;
      }
      
      return `SELECT SUM(${leftCol}) / NULLIF(SUM(${rightCol}), 0) AS result FROM sales_data`;
    }
    
    return `SELECT ${aggregationFunction}(${expression}) AS result FROM sales_data`;
  } catch (error) {
    console.error('Error generating numerical SQL:', error);
    throw error;
  }
}

// Generate SQL for categorical formula
function generateCategoricalSql(
  categorical: CategoricalFormula, 
  aggregation: string,
  activeFactMap?: Map<string, string>
): string {
  try {
    const { condition, thenValue, elseValue } = categorical;
    
    // Build CASE WHEN expression
    // Use factId if specified, or lookup the active fact ID for this internal name
    const factReference = (condition as any).factId || 
      (activeFactMap && condition.fact && activeFactMap.get(condition.fact)) || 
      condition.fact;
    const caseExpression = `CASE WHEN ${factReference} ${condition.operator} ${condition.value} THEN '${thenValue}' ELSE '${elseValue}' END`;
    
    // For categorical formulas, the aggregation doesn't really apply in the same way,
    // but we'll count the occurrences of each category
    return `SELECT ${caseExpression} AS category, COUNT(*) AS count FROM sales_data GROUP BY ${caseExpression}`;
  } catch (error) {
    console.error('Error generating categorical SQL:', error);
    throw error;
  }
}

// Generate Scala code for Spark SQL
async function generateScalaCode(sqlQuery: string, formulaName: string): Promise<string> {
  // Sanitize formula name for variable name
  const variableName = formulaName.toLowerCase().replace(/[^a-z0-9]/g, '_');
  
  return `// Scala code for ${formulaName}
import org.apache.spark.sql.functions._

// Define the formula query
val ${variableName}Query = """
${sqlQuery}
"""

// Execute the query
val ${variableName}Result = spark.sql(${variableName}Query)

// Display the result
${variableName}Result.show()

// Register as a temporary view for further analysis
${variableName}Result.createOrReplaceTempView("${variableName}_result")
`;
}

// Execute raw SQL
async function executeRawSql(sqlQuery: string): Promise<any[]> {
  try {
    console.log('Original SQL query:', sqlQuery);
    
    // First, get all active mappings to know which fact_id to use for each internal_name
    const activeMappingsResult = await db.execute(sql`
      SELECT f.internal_name, am.fact_id 
      FROM active_mappings am
      JOIN facts f ON am.fact_id = f.id
    `);
    
    // Create a mapping from internal_name to fact_id for active facts
    const activeFactsMap: Record<string, string> = {};
    for (const mapping of activeMappingsResult.rows) {
      const internalName = mapping.internal_name as string;
      const factId = mapping.fact_id as string;
      activeFactsMap[internalName] = factId;
    }
    
    console.log('Active facts mapping:', activeFactsMap);
    
    // Core facts map for direct column access
    const coreFactsMap: { [key: string]: string } = {
      'units': 'units',
      'revenue': 'revenue',
      'cost_per_unit': 'cost_per_unit',
      'cost_total': 'cost_total'
    };
    
    // Get all facts from the database with their calculations
    const allFacts = await db.execute(sql`
      SELECT id, internal_name, calculation, is_active 
      FROM facts
      WHERE is_active = true OR id IN (SELECT fact_id FROM active_mappings)
    `);
    
    // Create a mapping of fact ID to calculation and internal name to ID
    const factCalculations: Record<string, string> = {};
    const internalNameToId: Record<string, string> = {};
    const idToInternalName: Record<string, string> = {};
    
    for (const fact of allFacts.rows) {
      const id = fact.id as string;
      const internalName = fact.internal_name as string;
      const calculation = fact.calculation as string;
      const isActive = fact.is_active as boolean;
      
      factCalculations[id] = calculation;
      idToInternalName[id] = internalName;
      
      // Only store active facts in the internal name to ID mapping
      if (isActive) {
        internalNameToId[internalName] = id;
      }
    }
    
    console.log('Internal name to ID mapping:', internalNameToId);
    
    // Replace fact IDs (like 1_core_revenue) with their proper names or active versions
    let resolvedSql = sqlQuery;
    
    // First, handle any fact IDs in the query
    const factIdRegex = /\b(\d+_[a-zA-Z0-9_]+)\b/g;
    resolvedSql = resolvedSql.replace(factIdRegex, (match) => {
      // Extract the internal name part of the ID
      const parts = match.split('_');
      if (parts.length >= 3) {
        const internalName = parts.slice(2).join('_');
        
        // Check if there's an active mapping for this internal name
        if (activeFactsMap[internalName]) {
          const activeFactId = activeFactsMap[internalName];
          if (activeFactId !== match) { // Not referring to itself
            console.log(`Replacing ${match} with active fact ID: ${activeFactId}`);
            return activeFactId;
          }
        }
        
        // If it's a core fact we can refer directly to the column
        if (coreFactsMap[internalName]) {
          return internalName;
        }
      }
      
      return match;
    });
    
    // Now handle constants in active fact calculations
    for (const internalName in activeFactsMap) {
      const factId = activeFactsMap[internalName];
      const calculation = factCalculations[factId];
      
      if (calculation && calculation.includes('*')) {
        // Check for a constant multiplier
        const constMatch = calculation.match(/\*\s*(\d+\.?\d*|\.\d+)/);
        if (constMatch) {
          const constValue = constMatch[1];
          console.log(`Found constant multiplier for ${internalName}: ${constValue}`);
          
          // Handle special case: revenue * 0 => replace with 0
          if (internalName === 'revenue' && constValue === '0') {
            const revenuePattern = new RegExp(`\\brevenue\\b`, 'g');
            resolvedSql = resolvedSql.replace(revenuePattern, '0');
            console.log(`Replaced revenue with 0 in SQL`);
          } 
          // Otherwise add the multiplication
          else {
            const factPattern = new RegExp(`\\b${internalName}\\b`, 'g');
            resolvedSql = resolvedSql.replace(factPattern, `(${internalName} * ${constValue})`);
            console.log(`Applied multiplier to ${internalName} in SQL`);
          }
        }
      }
    }
    
    console.log('Final SQL to execute:', resolvedSql);
    
    // Execute the SQL query using drizzle
    const results = await db.execute(sql.raw(resolvedSql));
    return results.rows;
  } catch (error) {
    console.error('Error executing SQL:', error);
    throw error;
  }
}

// Get drill-down data for a formula
async function getDrillDownData(_definition: FormulaDefinition): Promise<any[]> {
  try {
    // For simpler implementation, let's just return all sales data 
    // This avoids complex SQL generation with fact references
    return await storage.getAllSalesData();
  } catch (error) {
    console.error('Error getting drill-down data:', error);
    throw error;
  }
}
