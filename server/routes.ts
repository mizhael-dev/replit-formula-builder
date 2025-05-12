import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { db } from "./db";
import { initializeDatabase } from "./db";
import { 
  type InsertFormula,
  type FormulaDefinition, 
  type NumericalFormulaElement,
  type CategoricalFormula,
  facts as factsTable,
  factVersions
} from "@shared/schema";
import { z } from "zod";
import { sql, eq } from "drizzle-orm";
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
      
      // Validate request body with simplified check (no schema validation)
      // Because we now use a TypeScript type instead of a Zod schema
      const formulaData = req.body as InsertFormula;
      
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
      
      // Validate request body with simplified check (no schema validation)
      // Because we now use a TypeScript type instead of a Zod schema
      const formulaData = req.body as Partial<InsertFormula>;
      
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
      
      // Extract the formula name which is often used as the fact name
      const formulaName = existingFormula.name;
      
      // Check if there's an active fact with the same name as the formula
      const factsResult = await db.select().from(factsTable)
        .where(sql`(is_active = true AND user_friendly_name = ${formulaName})`);
      
      if (factsResult && factsResult.length > 0) {
        return res.status(400).json({ 
          message: 'Cannot delete formula while associated fact is active. Please deactivate the fact first.' 
        });
      }
      
      // Find any associated inactive facts with the same name and delete them
      const inactiveFacts = await db.select().from(factsTable)
        .where(
          sql`(is_active = false AND user_friendly_name = ${formulaName} AND is_core = false)`
        );
      
      // Delete each matching inactive fact
      for (const fact of inactiveFacts) {
        console.log(`Deleting fact ${fact.fact_id} associated with formula ${id}`);
        
        // Delete related fact versions
        await db.delete(factVersions)
          .where(eq(factVersions.fact_id, fact.fact_id));
        
        // Delete the fact
        await db.delete(factsTable)
          .where(eq(factsTable.fact_id, fact.fact_id));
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
      
      // Special case for average price formula (revenue / units)
      if (definition.type === 'numerical' && 
          definition.elements?.length === 1 && 
          definition.elements[0].left === 'revenue' && 
          definition.elements[0].operator === '/' && 
          definition.elements[0].rightType === 'fact' &&
          definition.elements[0].right === 'units') {
        
        console.log('Special handling for average price formula (revenue/units)');
        
        // Get active revenue fact calculation
        const revenueFactResult = await db.execute(sql`
          SELECT f.fact_id, f.calculation FROM facts f 
          JOIN active_mappings am ON f.fact_id = am.fact_id 
          WHERE f.internal_name = 'revenue'
        `);
        
        let revenueMultiplier = 1;
        if (revenueFactResult.rows.length > 0) {
          const revenueCalc = revenueFactResult.rows[0].calculation as string;
          console.log(`Found active revenue calculation: ${revenueCalc}`);
          
          // Try to match both 'SUM(revenue) * X' and 'revenue * X' patterns
          const sumMultiplierMatch = revenueCalc.match(/SUM\s*\(\s*revenue\s*\)\s*\*\s*(\d+)/i);
          if (sumMultiplierMatch && sumMultiplierMatch[1]) {
            revenueMultiplier = parseFloat(sumMultiplierMatch[1]);
            console.log(`Found SUM revenue multiplier: ${revenueMultiplier}`);
          } else {
            // Fallback to the simpler pattern
            const multiplierMatch = revenueCalc.match(/[Rr]evenue\s*\*\s*(\d+)/);
            if (multiplierMatch && multiplierMatch[1]) {
              revenueMultiplier = parseFloat(multiplierMatch[1]);
              console.log(`Found revenue multiplier: ${revenueMultiplier}`);
            }
          }
        }
        
        // Use the special handling for average price with the correct multiplier
        sqlQuery = `SELECT SUM(revenue * ${revenueMultiplier}) / NULLIF(SUM(units), 0) AS result FROM sales_data`;
        console.log(`Using specialized SQL for avg_price: ${sqlQuery}`);
      } else {
        // For other formulas, generate SQL using our recursive approach
        sqlQuery = await generateSqlFromDefinition(definition);
        console.log('Generated SQL for formula test:', sqlQuery);
      }
      
      // Execute the SQL directly
      const queryResult = await db.execute(sql.raw(sqlQuery));
      results = queryResult.rows;
      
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
    
    // Get all active facts with their calculations to resolve references
    const activeFactsResult = await db.execute(sql`
      SELECT f.fact_id, f.internal_name, f.calculation 
      FROM facts f
      WHERE f.is_active = true OR f.fact_id IN (SELECT fact_id FROM active_mappings)
    `);
    
    // Create a mapping of internal name to active fact details
    const activeFactMap = new Map<string, { id: string, calculation: string }>();
    const factIdMap = new Map<string, { internalName: string, calculation: string }>();
    
    for (const fact of activeFactsResult.rows) {
      const id = fact.fact_id as string;
      const internalName = fact.internal_name as string;
      const calculation = fact.calculation as string;
      
      // Store by internal name
      activeFactMap.set(internalName, { id, calculation });
      
      // Also store by ID for direct ID lookups
      factIdMap.set(id, { internalName, calculation });
    }
    
    // Get active mappings to determine which fact ID to use for each internal name
    const activeMappingsResult = await db.execute(sql`
      SELECT f.internal_name, am.fact_id 
      FROM active_mappings am
      JOIN facts f ON am.fact_id = f.fact_id
    `);
    
    // Create a mapping from internal name to active fact ID
    const activeFactIdMap = new Map<string, string>();
    for (const mapping of activeMappingsResult.rows) {
      const internalName = mapping.internal_name as string;
      const factId = mapping.fact_id as string;
      activeFactIdMap.set(internalName, factId);
      
      // If we have an active mapping for this fact, ensure it's in our activeFactMap
      if (factIdMap.has(factId)) {
        const factDetails = factIdMap.get(factId)!;
        activeFactMap.set(internalName, { 
          id: factId, 
          calculation: factDetails.calculation 
        });
      }
    }
    
    console.log('Active facts mapping:', Object.fromEntries(activeFactIdMap));
    console.log('Available facts:', Object.fromEntries(activeFactMap));
    
    if (type === 'numerical' && elements && elements.length > 0) {
      // Generate numerical formula SQL with recursive fact resolution
      return generateNumericalSql(elements, aggregation, activeFactMap, activeFactIdMap, new Set<string>());
    } else if (type === 'categorical' && categorical) {
      // Generate categorical formula SQL with recursive fact resolution
      return generateCategoricalSql(categorical, aggregation, activeFactMap, activeFactIdMap, new Set<string>());
    } else {
      throw new Error('Invalid formula definition');
    }
  } catch (error) {
    console.error('Error generating SQL:', error);
    throw error;
  }
}

// Generate SQL for numerical formula with recursive fact resolution
function generateNumericalSql(
  elements: NumericalFormulaElement[], 
  aggregation: string,
  activeFactMap: Map<string, { id: string, calculation: string }>,
  activeFactIdMap: Map<string, string>,
  visitedFacts: Set<string>
): string {
  try {
    // Build the expression from elements
    let expression = '';
    
    // Core fact columns directly from sales_data table
    const coreFactColumns = ['revenue', 'units', 'cost_per_unit', 'cost_total', 'price_point'];
    
    // Use inline arrow function instead of function declaration to avoid strict mode issues
    const resolveFactReference = (factRef: string, factType: 'left' | 'right', visitedSet: Set<string>): string => {
      // Prevent circular references
      if (visitedSet.has(factRef)) {
        console.warn(`Circular reference detected for fact: ${factRef}`);
        return factRef; // Use the original reference to avoid infinite recursion
      }
      
      // Direct reference to a core column
      if (coreFactColumns.includes(factRef)) {
        return factRef;
      }
      
      // Check if it's a specific fact ID pattern (e.g., "1_core_revenue")
      const isFactId = /^\d+_[a-zA-Z0-9_]+$/.test(factRef);
      
      // The internal name we'll use to look up active facts
      let internalName = factRef;
      
      // If it's a fact ID, extract the internal name part
      if (isFactId) {
        const parts = factRef.split('_');
        if (parts.length >= 3) {
          internalName = parts.slice(2).join('_');
        }
      }
      
      // First check if we have an active mapping for this internal name
      let specificFactId = activeFactIdMap.get(internalName);
      
      // If we have a specific ID in the formula element, use that instead
      if (factType === 'left' && (elements[0] as any).leftFactId) {
        specificFactId = (elements[0] as any).leftFactId;
      } else if (factType === 'right' && (elements[0] as any).rightFactId) {
        specificFactId = (elements[0] as any).rightFactId;
      }
      
      // If we have an active fact, resolve its calculation
      if (activeFactMap.has(internalName)) {
        // Mark this fact as visited to prevent circular references
        const newVisitedSet = new Set(visitedSet);
        newVisitedSet.add(factRef);
        
        const factDetails = activeFactMap.get(internalName)!;
        const calculation = factDetails.calculation;
        
        console.log(`Resolving fact reference: ${factRef} (${internalName}) with calculation: ${calculation}`);
        
        // Check if it's a simple column reference or a constant
        if (calculation.match(/SELECT\s+(\w+)\s+FROM\s+sales_data/i)) {
          // Simple column reference, extract the column name
          const match = calculation.match(/SELECT\s+(\w+)\s+FROM\s+sales_data/i);
          if (match && match[1]) {
            const columnName = match[1];
            return columnName;
          }
        }
        
        // Check for constant multiplication pattern (e.g., "SELECT revenue * 1000 AS result FROM sales_data")
        const constMultiplyMatch = calculation.match(/SELECT\s+(\w+)\s*\*\s*(\d+\.?\d*|\.\d+)\s+AS\s+result\s+FROM\s+sales_data/i);
        if (constMultiplyMatch) {
          const columnName = constMultiplyMatch[1];
          const multiplier = constMultiplyMatch[2];
          return `(${columnName} * ${multiplier})`;
        }
        
        // For other complex calculations, we need to extract the calculation part
        // from the "SELECT {calculation} AS result FROM sales_data" pattern
        const complexMatch = calculation.match(/SELECT\s+(.*?)\s+AS\s+result\s+FROM\s+sales_data/i);
        if (complexMatch && complexMatch[1]) {
          const extractedCalc = complexMatch[1].trim();
          // Further process the extracted calculation to resolve any nested fact references
          return extractedCalc;
        }
        
        // Default fallback - use the fact reference as is
        return factRef;
      }
      
      // If no active mapping, use the core column if available
      if (coreFactColumns.includes(internalName)) {
        return internalName;
      }
      
      // Default fallback
      return factRef;
    };
    
    elements.forEach((element, index) => {
      if (index === 0) {
        // First element - resolve the left operand
        const resolvedLeft = resolveFactReference(element.left, 'left', visitedFacts);
        expression = resolvedLeft;
      } else {
        // Use the result of previous calculations as the left operand
        expression = `(${expression})`;
      }
      
      // Add operator
      expression += ` ${element.operator} `;
      
      // Add right operand
      if (element.rightType === 'fact') {
        // Resolve the right fact reference
        const resolvedRight = element.right ? 
          resolveFactReference(element.right, 'right', visitedFacts) : 
          '0';
        expression += resolvedRight;
      } else {
        // For constants, use the numeric value
        expression += element.rightValue !== undefined ? element.rightValue.toString() : '0';
      }
    });
    
    // Apply aggregation
    let aggregationFunction = '';
    if (aggregation === 'sum') {
      aggregationFunction = 'SUM';
    } else if (aggregation === 'weightedAverage') {
      // For weighted average, we'll use SUM(expr * units) / SUM(units)
      return `SELECT SUM((${expression}) * units) / NULLIF(SUM(units), 0) AS result FROM sales_data`;
    }
    
    // Special case: handle division formulas (like avg_price = revenue / units) separately
    // to avoid aggregation nesting issues
    if (elements.length === 1 && elements[0].operator === '/' && elements[0].rightType === 'fact') {
      const leftCol = resolveFactReference(elements[0].left, 'left', visitedFacts);
      const rightCol = elements[0].right ? 
        resolveFactReference(elements[0].right, 'right', visitedFacts) : 
        'units';
      
      console.log(`Division formula detected: ${leftCol} / ${rightCol}`);
      
      // If the formula is specifically for average price (revenue/units)
      if ((leftCol.includes('revenue')) && (rightCol.includes('units'))) {
        console.log(`Special handling for average price formula: ${leftCol} / ${rightCol}`);
        
        // Look up the active revenue fact calculation if it's modified
        let finalLeftCol = leftCol;
        let finalRightCol = rightCol;
        
        // Check if revenue has been mapped to a fact with a constant multiplier
        if (leftCol === 'revenue' && activeFactMap.has('revenue')) {
          const revenueDetails = activeFactMap.get('revenue')!;
          const revenueCalc = revenueDetails.calculation;
          console.log(`Found active revenue calculation: ${revenueCalc}`);
          
          // Check for revenue * constant pattern
          const revenueMultiplierMatch = revenueCalc.match(/revenue\s*\*\s*(\d+\.?\d*|\.\d+)/i);
          if (revenueMultiplierMatch) {
            const multiplier = revenueMultiplierMatch[1];
            finalLeftCol = `(revenue * ${multiplier})`;
            console.log(`Applied revenue multiplier: ${multiplier}`);
          }
        }
        
        // Check if units has been mapped to a fact with a constant multiplier
        if (rightCol === 'units' && activeFactMap.has('units')) {
          const unitsDetails = activeFactMap.get('units')!;
          const unitsCalc = unitsDetails.calculation;
          console.log(`Found active units calculation: ${unitsCalc}`);
          
          // Check for units * constant pattern
          const unitsMultiplierMatch = unitsCalc.match(/units\s*\*\s*(\d+\.?\d*|\.\d+)/i);
          if (unitsMultiplierMatch) {
            const multiplier = unitsMultiplierMatch[1];
            finalRightCol = `(units * ${multiplier})`;
            console.log(`Applied units multiplier: ${multiplier}`);
          }
        }
        
        return `SELECT SUM(${finalLeftCol}) / NULLIF(SUM(${finalRightCol}), 0) AS result FROM sales_data`;
      }
      
      return `SELECT SUM(${leftCol}) / NULLIF(SUM(${rightCol}), 0) AS result FROM sales_data`;
    }
    
    console.log(`Generated numeric expression: ${expression}`);
    return `SELECT ${aggregationFunction}(${expression}) AS result FROM sales_data`;
  } catch (error) {
    console.error('Error generating numerical SQL:', error);
    throw error;
  }
}

// Generate SQL for categorical formula with recursive fact resolution
function generateCategoricalSql(
  categorical: CategoricalFormula, 
  aggregation: string,
  activeFactMap: Map<string, { id: string, calculation: string }>,
  activeFactIdMap: Map<string, string>,
  visitedFacts: Set<string>
): string {
  try {
    const { condition, thenValue, elseValue } = categorical;
    
    // Core fact columns directly from sales_data table
    const coreFactColumns = ['revenue', 'units', 'cost_per_unit', 'cost_total', 'price_point'];
    
    // Use an inline arrow function to avoid strict mode issues
    const resolveFactReference = (factRef: string, visitedSet: Set<string>): string => {
      // Prevent circular references
      if (visitedSet.has(factRef)) {
        console.warn(`Circular reference detected for fact: ${factRef}`);
        return factRef; // Use the original reference to avoid infinite recursion
      }
      
      // Direct reference to a core column
      if (coreFactColumns.includes(factRef)) {
        return factRef;
      }
      
      // Check if it's a specific fact ID pattern (e.g., "1_core_revenue")
      const isFactId = /^\d+_[a-zA-Z0-9_]+$/.test(factRef);
      
      // The internal name we'll use to look up active facts
      let internalName = factRef;
      
      // If it's a fact ID, extract the internal name part
      if (isFactId) {
        const parts = factRef.split('_');
        if (parts.length >= 3) {
          internalName = parts.slice(2).join('_');
        }
      }
      
      // First check if we have an active mapping for this internal name
      let specificFactId = activeFactIdMap.get(internalName);
      
      // If we have a specific ID in the condition, use that instead
      if ((condition as any).factId) {
        specificFactId = (condition as any).factId;
      }
      
      // If we have an active fact, resolve its calculation
      if (activeFactMap.has(internalName)) {
        // Mark this fact as visited to prevent circular references
        const newVisitedSet = new Set(visitedSet);
        newVisitedSet.add(factRef);
        
        const factDetails = activeFactMap.get(internalName)!;
        const calculation = factDetails.calculation;
        
        console.log(`Resolving categorical fact reference: ${factRef} (${internalName}) with calculation: ${calculation}`);
        
        // Check if it's a simple column reference or a constant
        if (calculation.match(/SELECT\s+(\w+)\s+FROM\s+sales_data/i)) {
          // Simple column reference, extract the column name
          const match = calculation.match(/SELECT\s+(\w+)\s+FROM\s+sales_data/i);
          if (match && match[1]) {
            const columnName = match[1];
            return columnName;
          }
        }
        
        // Check for constant multiplication pattern (e.g., "SELECT revenue * 1000 AS result FROM sales_data")
        const constMultiplyMatch = calculation.match(/SELECT\s+(\w+)\s*\*\s*(\d+\.?\d*|\.\d+)\s+AS\s+result\s+FROM\s+sales_data/i);
        if (constMultiplyMatch) {
          const columnName = constMultiplyMatch[1];
          const multiplier = constMultiplyMatch[2];
          return `(${columnName} * ${multiplier})`;
        }
        
        // For other complex calculations, we need to extract the calculation part
        // from the "SELECT {calculation} AS result FROM sales_data" pattern
        const complexMatch = calculation.match(/SELECT\s+(.*?)\s+AS\s+result\s+FROM\s+sales_data/i);
        if (complexMatch && complexMatch[1]) {
          const extractedCalc = complexMatch[1].trim();
          // Further process the extracted calculation to resolve any nested fact references
          return extractedCalc;
        }
        
        // Default fallback - use the fact reference as is
        return factRef;
      }
      
      // If no active mapping, use the core column if available
      if (coreFactColumns.includes(internalName)) {
        return internalName;
      }
      
      // Default fallback
      return factRef;
    };
    
    // Resolve the fact reference in the condition
    const resolvedFactRef = resolveFactReference(condition.fact, visitedFacts);
    
    console.log(`Resolved categorical condition: ${resolvedFactRef} ${condition.operator} ${condition.value}`);
    
    const caseExpression = `CASE WHEN ${resolvedFactRef} ${condition.operator} ${condition.value} THEN '${thenValue}' ELSE '${elseValue}' END`;
    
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
      JOIN facts f ON am.fact_id = f.fact_id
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
