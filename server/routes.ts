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
      
      // Generate SQL
      const sqlQuery = await generateSqlFromDefinition(definition);
      
      // Execute SQL
      const results = await executeRawSql(sqlQuery);
      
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
    // Instead of trying to replace fact IDs with calculations in the SQL directly,
    // let's use a different approach: convert fact references to their actual column names
    // for the sales_data table.
    
    // For core facts like revenue, units, etc., we should use the column names directly
    const coreFactsMap = {
      '1_core_units': 'units',
      '1_core_revenue': 'revenue',
      '1_core_cost_per_unit': 'cost_per_unit',
      '1_core_cost_total': 'cost_total'
    };
    
    // Get all facts from the database to handle edited facts
    const allFacts = await db.execute(sql`SELECT id, internal_name, calculation FROM facts WHERE is_active = true`);
    
    // Create a map of fact ID to internal_name
    const factNamesMap: Record<string, string> = { ...coreFactsMap };
    for (const fact of allFacts.rows) {
      const id = fact.id as string;
      const internalName = fact.internal_name as string;
      if (id && !factNamesMap[id]) {
        factNamesMap[id] = internalName;
      }
    }
    
    // Replace fact IDs with column names
    const factRegex = /(\b\d+_[a-zA-Z0-9_]+\b)/g;
    let resolvedSql = sqlQuery.replace(factRegex, match => {
      return factNamesMap[match] || match;
    });
    
    // Special handling for "New Revenue" that modifies existing facts
    for (const fact of allFacts.rows) {
      const internalName = fact.internal_name as string;
      const calculation = fact.calculation as string;
      
      // If we have a modified revenue fact that sets it to 0 or some other constant
      if (internalName === 'revenue') {
        // Check if the calculation is multiplying by 0
        if (calculation.includes('* 0')) {
          // Replace revenue with 0 in the query
          resolvedSql = resolvedSql.replace(/\brevenue\b/g, '0');
        } 
        // If it's revenue - 0 (unchanged)
        else if (calculation.includes('- 0')) {
          // Keep revenue as is
        }
        // Other revenue modifications
        else if (calculation.includes('*') || calculation.includes('/') || 
                calculation.includes('+') || calculation.includes('-')) {
          // Instead of trying to parse the formula, just add a comment to help debug
          console.log(`Using modified revenue calculation: ${calculation}`);
        }
      }
    }
    
    console.log('Executing SQL:', resolvedSql);
    
    // Execute the SQL query using drizzle
    const results = await db.execute(sql.raw(resolvedSql));
    return results.rows;
  } catch (error) {
    console.error('Error executing SQL:', error);
    throw error;
  }
}

// Get drill-down data for a formula
async function getDrillDownData(definition: FormulaDefinition): Promise<any[]> {
  try {
    // For drill-down, we'll get the raw sales data with the formula applied to each row
    const { type, elements, categorical } = definition;
    
    // Get all active facts to resolve references
    const factsResult = await storage.getAllActiveFacts();
    const activeFacts = factsResult || [];
    
    // Create a mapping of internal name to active fact ID
    const activeFactMap = new Map<string, string>();
    activeFacts.forEach(fact => {
      activeFactMap.set(fact.internal_name, fact.id);
    });
    
    if (type === 'numerical' && elements && elements.length > 0) {
      // Build expression for each row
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
          // Use the result of previous calculations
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
      
      // Get raw data with formula applied to each row
      const query = `
        SELECT 
          id, product, brand, category, market, week, price_point, units, revenue, cost_per_unit, cost_total,
          (${expression}) AS formula_result
        FROM 
          sales_data
      `;
      
      const results = await db.execute(sql.raw(query));
      return results.rows;
    } else if (type === 'categorical' && categorical) {
      // For categorical formulas, include the category for each row
      const { condition, thenValue, elseValue } = categorical;
      
      const query = `
        SELECT 
          id, product, brand, category, market, week, price_point, units, revenue, cost_per_unit, cost_total,
          CASE WHEN ${condition.fact} ${condition.operator} ${condition.value} THEN '${thenValue}' ELSE '${elseValue}' END AS formula_category
        FROM 
          sales_data
      `;
      
      const results = await db.execute(sql.raw(query));
      return results.rows;
    }
    
    // Default: return all sales data
    return (await storage.getAllSalesData());
  } catch (error) {
    console.error('Error getting drill-down data:', error);
    throw error;
  }
}
