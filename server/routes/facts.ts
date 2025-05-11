import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { sql } from 'drizzle-orm';
import { db } from '../db';

const factsRouter = Router();

// Get all facts
factsRouter.get('/', async (_req: Request, res: Response) => {
  try {
    // Use SQL template literals for proper parameter handling
    const facts = await db.execute(sql`
      SELECT f.*, 
        CASE WHEN am.fact_id IS NOT NULL THEN TRUE ELSE FALSE END as is_active
      FROM facts f
      LEFT JOIN active_mappings am ON f.internal_name = am.internal_name AND am.fact_id = f.id
      ORDER BY f.internal_name, f.id
    `);
    
    res.json(facts.rows);
  } catch (error) {
    console.error('Error fetching facts:', error);
    res.status(500).json({ message: 'Failed to fetch facts' });
  }
});

// Get fact by ID
factsRouter.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    const fact = await db.execute(sql`
      SELECT f.*, 
        CASE WHEN am.fact_id IS NOT NULL THEN TRUE ELSE FALSE END as is_active
      FROM facts f
      LEFT JOIN active_mappings am ON f.internal_name = am.internal_name AND am.fact_id = f.id
      WHERE f.id = ${id}
    `);
    
    if (!fact.rows.length) {
      return res.status(404).json({ message: 'Fact not found' });
    }
    
    res.json(fact.rows[0]);
  } catch (error) {
    console.error('Error fetching fact:', error);
    res.status(500).json({ message: 'Failed to fetch fact' });
  }
});

// Get facts by internal name
factsRouter.get('/by-internal-name/:internalName', async (req: Request, res: Response) => {
  try {
    const internalName = req.params.internalName;
    const facts = await db.execute(sql`
      SELECT f.*, 
        CASE WHEN am.fact_id IS NOT NULL THEN TRUE ELSE FALSE END as is_active
      FROM facts f
      LEFT JOIN active_mappings am ON f.internal_name = am.internal_name AND am.fact_id = f.id
      WHERE f.internal_name = ${internalName}
      ORDER BY f.id
    `);
    
    res.json(facts.rows);
  } catch (error) {
    console.error('Error fetching facts by internal name:', error);
    res.status(500).json({ message: 'Failed to fetch facts' });
  }
});

// Create a new fact
factsRouter.post('/', async (req: Request, res: Response) => {
  try {
    const factSchema = z.object({
      id: z.string(),
      internal_name: z.string(),
      user_friendly_name: z.string(),
      calculation: z.string(),
      is_core: z.boolean().default(false)
    });
    
    const factData = factSchema.parse(req.body);
    
    // Check if fact with the same ID already exists
    const existingFact = await db.execute(sql`
      SELECT id FROM facts WHERE id = ${factData.id}
    `);
    
    if (existingFact.rows.length) {
      return res.status(409).json({ message: 'Fact with this ID already exists' });
    }
    
    // Insert the new fact
    const result = await db.execute(sql`
      INSERT INTO facts (id, internal_name, user_friendly_name, calculation, is_core)
      VALUES (${factData.id}, ${factData.internal_name}, ${factData.user_friendly_name}, 
              ${factData.calculation}, ${factData.is_core})
      RETURNING *
    `);
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Invalid fact data', errors: error.errors });
    }
    console.error('Error creating fact:', error);
    res.status(500).json({ message: 'Failed to create fact' });
  }
});

// Update a fact
factsRouter.put('/:id', async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    
    // Get the existing fact
    const existingFactResult = await db.execute(sql`
      SELECT * FROM facts WHERE id = ${id}
    `);
    
    if (!existingFactResult.rows.length) {
      return res.status(404).json({ message: 'Fact not found' });
    }
    
    const existingFact = existingFactResult.rows[0];
    
    const factSchema = z.object({
      user_friendly_name: z.string().optional(),
      calculation: z.string().optional(),
      updated_by: z.string().default('system')
    });
    
    const updateData = factSchema.parse(req.body);
    
    // Save the current version before updating
    await db.execute(sql`
      INSERT INTO fact_versions (fact_id, calculation, user_friendly_name, updated_by)
      VALUES (${id}, ${existingFact.calculation}, ${existingFact.user_friendly_name}, ${updateData.updated_by})
    `);
    
    // Update the fact - handle different field combinations
    let result;
    if (updateData.user_friendly_name && updateData.calculation) {
      result = await db.execute(sql`
        UPDATE facts
        SET user_friendly_name = ${updateData.user_friendly_name}, 
            calculation = ${updateData.calculation},
            updated_at = NOW()
        WHERE id = ${id}
        RETURNING *
      `);
    } else if (updateData.user_friendly_name) {
      result = await db.execute(sql`
        UPDATE facts
        SET user_friendly_name = ${updateData.user_friendly_name}, 
            updated_at = NOW()
        WHERE id = ${id}
        RETURNING *
      `);
    } else if (updateData.calculation) {
      result = await db.execute(sql`
        UPDATE facts
        SET calculation = ${updateData.calculation},
            updated_at = NOW()
        WHERE id = ${id}
        RETURNING *
      `);
    } else {
      return res.status(400).json({ message: 'No fields to update' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Invalid fact data', errors: error.errors });
    }
    console.error('Error updating fact:', error);
    res.status(500).json({ message: 'Failed to update fact' });
  }
});

// Delete a fact
factsRouter.delete('/:id', async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    
    // Check if fact exists and is not a core fact
    const factResult = await db.execute(sql`
      SELECT * FROM facts WHERE id = ${id}
    `);
    
    if (!factResult.rows.length) {
      return res.status(404).json({ message: 'Fact not found' });
    }
    
    const fact = factResult.rows[0];
    if (fact.is_core) {
      return res.status(403).json({ message: 'Core facts cannot be deleted' });
    }
    
    // Delete fact versions first
    await db.execute(sql`DELETE FROM fact_versions WHERE fact_id = ${id}`);
    
    // Remove any active mappings for this fact
    await db.execute(sql`DELETE FROM active_mappings WHERE fact_id = ${id}`);
    
    // Delete the fact
    await db.execute(sql`DELETE FROM facts WHERE id = ${id}`);
    
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting fact:', error);
    res.status(500).json({ message: 'Failed to delete fact' });
  }
});

// Get history (versions) of a fact
factsRouter.get('/:id/versions', async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    
    // Check if fact exists
    const factResult = await db.execute(sql`
      SELECT * FROM facts WHERE id = ${id}
    `);
    
    if (!factResult.rows.length) {
      return res.status(404).json({ message: 'Fact not found' });
    }
    
    // Get versions
    const versionsResult = await db.execute(sql`
      SELECT * FROM fact_versions 
      WHERE fact_id = ${id}
      ORDER BY updated_at DESC
    `);
    
    res.json(versionsResult.rows);
  } catch (error) {
    console.error('Error fetching fact versions:', error);
    res.status(500).json({ message: 'Failed to fetch fact versions' });
  }
});

// Revert to a previous version
factsRouter.post('/:id/revert/:versionId', async (req: Request, res: Response) => {
  try {
    const id = req.params.id;
    const versionId = parseInt(req.params.versionId);
    const updatedBy = req.body.updated_by || 'system';
    
    // Check if fact exists
    const factResult = await db.execute(sql`
      SELECT * FROM facts WHERE id = ${id}
    `);
    
    if (!factResult.rows.length) {
      return res.status(404).json({ message: 'Fact not found' });
    }
    
    // Check if version exists and belongs to this fact
    const versionResult = await db.execute(sql`
      SELECT * FROM fact_versions 
      WHERE version_id = ${versionId} AND fact_id = ${id}
    `);
    
    if (!versionResult.rows.length) {
      return res.status(404).json({ message: 'Version not found or does not belong to this fact' });
    }
    
    const version = versionResult.rows[0];
    const currentFact = factResult.rows[0];
    
    // Save current state as a new version
    await db.execute(sql`
      INSERT INTO fact_versions (fact_id, calculation, user_friendly_name, updated_by)
      VALUES (${id}, ${currentFact.calculation}, ${currentFact.user_friendly_name}, ${updatedBy})
    `);
    
    // Update fact with version data
    await db.execute(sql`
      UPDATE facts
      SET calculation = ${version.calculation}, 
          user_friendly_name = ${version.user_friendly_name}, 
          updated_at = NOW()
      WHERE id = ${id}
    `);
    
    // Get the updated fact
    const updatedFactResult = await db.execute(sql`
      SELECT * FROM facts WHERE id = ${id}
    `);
    
    res.json(updatedFactResult.rows[0]);
  } catch (error) {
    console.error('Error reverting fact:', error);
    res.status(500).json({ message: 'Failed to revert fact' });
  }
});

// Set active fact for an internal name
factsRouter.post('/set-active/:factId', async (req: Request, res: Response) => {
  try {
    const factId = req.params.factId;
    const mappedBy = req.body.mapped_by || 'system';

    // Get the fact to verify it exists and get its internal name
    const factResult = await db.execute(sql`
      SELECT * FROM facts WHERE id = ${factId}
    `);
    
    if (!factResult.rows.length) {
      return res.status(404).json({ message: 'Fact not found' });
    }
    
    const fact = factResult.rows[0];
    const internalName = fact.internal_name;
    
    // Check if mapping already exists
    const existingMapping = await db.execute(sql`
      SELECT * FROM active_mappings WHERE internal_name = ${internalName}
    `);
    
    if (existingMapping.rows.length > 0) {
      // Update existing mapping
      await db.execute(sql`
        UPDATE active_mappings 
        SET fact_id = ${factId}, mapped_by = ${mappedBy}, mapped_at = NOW()
        WHERE internal_name = ${internalName}
      `);
    } else {
      // Create new mapping
      await db.execute(sql`
        INSERT INTO active_mappings (internal_name, fact_id, mapped_by)
        VALUES (${internalName}, ${factId}, ${mappedBy})
      `);
    }
    
    res.status(200).json({ 
      message: 'Successfully set active fact',
      internal_name: internalName,
      fact_id: factId
    });
  } catch (error) {
    console.error('Error setting active fact:', error);
    res.status(500).json({ message: 'Failed to set active fact' });
  }
});

export default factsRouter;