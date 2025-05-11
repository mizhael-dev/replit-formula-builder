import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { sql } from 'drizzle-orm';
import { db } from '../db';

const factsRouter = Router();

// Get all facts
factsRouter.get('/', async (_req: Request, res: Response) => {
  try {
    // Use raw SQL to get facts with their active status
    const facts = await db.execute(sql.raw(`
      SELECT f.*, 
        CASE WHEN am.fact_id IS NOT NULL THEN TRUE ELSE FALSE END as is_active
      FROM facts f
      LEFT JOIN active_mappings am ON f.internal_name = am.internal_name AND am.fact_id = f.id
      ORDER BY f.internal_name, f.id
    `));
    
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
    const fact = await db.execute(sql.raw(`
      SELECT f.*, 
        CASE WHEN am.fact_id IS NOT NULL THEN TRUE ELSE FALSE END as is_active
      FROM facts f
      LEFT JOIN active_mappings am ON f.internal_name = am.internal_name AND am.fact_id = f.id
      WHERE f.id = $1
    `, [id]));
    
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
    const facts = await db.execute(sql.raw(`
      SELECT f.*, 
        CASE WHEN am.fact_id IS NOT NULL THEN TRUE ELSE FALSE END as is_active
      FROM facts f
      LEFT JOIN active_mappings am ON f.internal_name = am.internal_name AND am.fact_id = f.id
      WHERE f.internal_name = $1
      ORDER BY f.id
    `, [internalName]));
    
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
    const existingFact = await db.execute(sql.raw(`
      SELECT id FROM facts WHERE id = $1
    `, [factData.id]));
    
    if (existingFact.rows.length) {
      return res.status(409).json({ message: 'Fact with this ID already exists' });
    }
    
    // Insert the new fact
    const result = await db.execute(sql.raw(`
      INSERT INTO facts (id, internal_name, user_friendly_name, calculation, is_core)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `, [factData.id, factData.internal_name, factData.user_friendly_name, factData.calculation, factData.is_core]));
    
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
    const existingFactResult = await db.execute(sql.raw(`
      SELECT * FROM facts WHERE id = $1
    `, [id]));
    
    if (!existingFactResult.rows.length) {
      return res.status(404).json({ message: 'Fact not found' });
    }
    
    const existingFact = existingFactResult.rows[0];
    
    const factSchema = z.object({
      user_friendly_name: z.string().optional(),
      calculation: z.string().optional()
    });
    
    const updateData = factSchema.parse(req.body);
    
    // Save the current version before updating
    await db.execute(sql.raw(`
      INSERT INTO fact_versions (fact_id, calculation, user_friendly_name, updated_by)
      VALUES ($1, $2, $3, $4)
    `, [id, existingFact.calculation, existingFact.user_friendly_name, req.body.updated_by || 'system']));
    
    // Update the fact
    const updateFields = [];
    const updateValues = [id];
    let paramCounter = 2;
    
    if (updateData.user_friendly_name !== undefined) {
      updateFields.push(`user_friendly_name = $${paramCounter++}`);
      updateValues.push(updateData.user_friendly_name);
    }
    
    if (updateData.calculation !== undefined) {
      updateFields.push(`calculation = $${paramCounter++}`);
      updateValues.push(updateData.calculation);
    }
    
    updateFields.push(`updated_at = NOW()`);
    
    if (updateFields.length === 1) {
      // Only updated_at field, no actual changes
      return res.status(400).json({ message: 'No fields to update' });
    }
    
    const result = await db.execute(sql.raw(`
      UPDATE facts
      SET ${updateFields.join(', ')}
      WHERE id = $1
      RETURNING *
    `, updateValues));
    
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
    const factResult = await db.execute(sql.raw(`
      SELECT * FROM facts WHERE id = $1
    `, [id]));
    
    if (!factResult.rows.length) {
      return res.status(404).json({ message: 'Fact not found' });
    }
    
    const fact = factResult.rows[0];
    if (fact.is_core) {
      return res.status(403).json({ message: 'Core facts cannot be deleted' });
    }
    
    // Delete fact versions first
    await db.execute(sql.raw(`DELETE FROM fact_versions WHERE fact_id = $1`, [id]));
    
    // Remove any active mappings for this fact
    await db.execute(sql.raw(`DELETE FROM active_mappings WHERE fact_id = $1`, [id]));
    
    // Delete the fact
    await db.execute(sql.raw(`DELETE FROM facts WHERE id = $1`, [id]));
    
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
    const factResult = await db.execute(sql.raw(`
      SELECT * FROM facts WHERE id = $1
    `, [id]));
    
    if (!factResult.rows.length) {
      return res.status(404).json({ message: 'Fact not found' });
    }
    
    // Get versions
    const versionsResult = await db.execute(sql.raw(`
      SELECT * FROM fact_versions 
      WHERE fact_id = $1
      ORDER BY updated_at DESC
    `, [id]));
    
    res.json(versionsResult.rows);
  } catch (error) {
    console.error('Error fetching fact versions:', error);
    res.status(500).json({ message: 'Failed to fetch fact versions' });
  }
});

// Revert to a previous version
factsRouter.post('/:id/revert/:versionId', async (req: Request, res: Response) => {
  try {
    const { id, versionId } = req.params;
    const updatedBy = req.body.updated_by || 'system';
    
    // Check if fact exists
    const factResult = await db.execute(sql.raw(`
      SELECT * FROM facts WHERE id = $1
    `, [id]));
    
    if (!factResult.rows.length) {
      return res.status(404).json({ message: 'Fact not found' });
    }
    
    // Check if version exists and belongs to this fact
    const versionResult = await db.execute(sql.raw(`
      SELECT * FROM fact_versions 
      WHERE version_id = $1 AND fact_id = $2
    `, [versionId, id]));
    
    if (!versionResult.rows.length) {
      return res.status(404).json({ message: 'Version not found or does not belong to this fact' });
    }
    
    const version = versionResult.rows[0];
    const currentFact = factResult.rows[0];
    
    // Save current state as a new version
    await db.execute(sql.raw(`
      INSERT INTO fact_versions (fact_id, calculation, user_friendly_name, updated_by)
      VALUES ($1, $2, $3, $4)
    `, [id, currentFact.calculation, currentFact.user_friendly_name, updatedBy]));
    
    // Update fact with version data
    await db.execute(sql.raw(`
      UPDATE facts
      SET calculation = $1, user_friendly_name = $2, updated_at = NOW()
      WHERE id = $3
    `, [version.calculation, version.user_friendly_name, id]));
    
    // Get the updated fact
    const updatedFactResult = await db.execute(sql.raw(`
      SELECT * FROM facts WHERE id = $1
    `, [id]));
    
    res.json(updatedFactResult.rows[0]);
  } catch (error) {
    console.error('Error reverting fact:', error);
    res.status(500).json({ message: 'Failed to revert fact' });
  }
});

export default factsRouter;