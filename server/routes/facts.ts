import { Router, Request, Response } from 'express';
import { storage } from '../storage';
import { db } from '../db';
import { facts, factVersions, activeMappings } from '@shared/schema';
import { and, eq } from 'drizzle-orm';

export const factsRouter = Router();

// Get all facts
factsRouter.get('/', async (_req: Request, res: Response) => {
  try {
    const allFacts = await db.select().from(facts);
    res.json(allFacts);
  } catch (error) {
    console.error('Error fetching facts:', error);
    res.status(500).json({ error: 'Failed to fetch facts' });
  }
});

// Get fact by ID
factsRouter.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const [fact] = await db.select().from(facts).where(eq(facts.id, id));
    
    if (!fact) {
      return res.status(404).json({ error: 'Fact not found' });
    }
    
    res.json(fact);
  } catch (error) {
    console.error('Error fetching fact:', error);
    res.status(500).json({ error: 'Failed to fetch fact' });
  }
});

// Get fact by internal name
factsRouter.get('/by-internal-name/:internalName', async (req: Request, res: Response) => {
  try {
    const { internalName } = req.params;
    const [fact] = await db.select().from(facts).where(eq(facts.internal_name, internalName));
    
    if (!fact) {
      return res.status(404).json({ error: 'Fact not found' });
    }
    
    res.json(fact);
  } catch (error) {
    console.error('Error fetching fact by internal name:', error);
    res.status(500).json({ error: 'Failed to fetch fact' });
  }
});

// Create a new fact
factsRouter.post('/', async (req: Request, res: Response) => {
  try {
    const { id, internal_name, user_friendly_name, calculation, is_core } = req.body;
    
    // Validate required fields
    if (!id || !internal_name || !user_friendly_name || !calculation) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    // Check if fact with same ID or internal_name already exists
    const [existingFact] = await db.select({ id: facts.id })
      .from(facts)
      .where(
        eq(facts.id, id)
      );
      
    if (existingFact) {
      return res.status(400).json({ error: 'A fact with this ID already exists' });
    }
    
    const [existingFactByName] = await db.select({ id: facts.id })
      .from(facts)
      .where(
        eq(facts.internal_name, internal_name)
      );
      
    if (existingFactByName) {
      return res.status(400).json({ error: 'A fact with this internal name already exists' });
    }
    
    // Insert new fact
    const [newFact] = await db.insert(facts).values({
      id,
      internal_name,
      user_friendly_name,
      calculation,
      is_core: is_core || false,
      is_active: false,
      created_at: new Date(),
      updated_at: new Date()
    }).returning();
    
    // Create initial version
    await db.insert(factVersions).values({
      fact_id: id,
      calculation,
      user_friendly_name,
      updated_at: new Date(),
      updated_by: 'system'
    });
    
    res.status(201).json(newFact);
  } catch (error) {
    console.error('Error creating fact:', error);
    res.status(500).json({ error: 'Failed to create fact' });
  }
});

// Update a fact
factsRouter.put('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { user_friendly_name, calculation, updated_by = 'system' } = req.body;
    
    // Check if fact exists
    const [existingFact] = await db.select().from(facts).where(eq(facts.id, id));
    
    if (!existingFact) {
      return res.status(404).json({ error: 'Fact not found' });
    }
    
    // Update the fact
    const [updatedFact] = await db.update(facts)
      .set({
        user_friendly_name: user_friendly_name || existingFact.user_friendly_name,
        calculation: calculation || existingFact.calculation,
        updated_at: new Date()
      })
      .where(eq(facts.id, id))
      .returning();
    
    // Create new version
    await db.insert(factVersions).values({
      fact_id: id,
      calculation: updatedFact.calculation,
      user_friendly_name: updatedFact.user_friendly_name,
      updated_at: new Date(),
      updated_by
    });
    
    res.json(updatedFact);
  } catch (error) {
    console.error('Error updating fact:', error);
    res.status(500).json({ error: 'Failed to update fact' });
  }
});

// Delete a fact
factsRouter.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    // Check if fact exists
    const [existingFact] = await db.select().from(facts).where(eq(facts.id, id));
    
    if (!existingFact) {
      return res.status(404).json({ error: 'Fact not found' });
    }
    
    // Check if the fact is a core fact
    if (existingFact.is_core) {
      return res.status(400).json({ error: 'Cannot delete a core fact' });
    }
    
    // Delete related active mappings
    await db.delete(activeMappings)
      .where(eq(activeMappings.fact_id, id));
    
    // Delete related versions
    await db.delete(factVersions)
      .where(eq(factVersions.fact_id, id));
    
    // Delete the fact
    await db.delete(facts)
      .where(eq(facts.id, id));
    
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting fact:', error);
    res.status(500).json({ error: 'Failed to delete fact' });
  }
});

// Get all versions of a fact
factsRouter.get('/:id/versions', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    // Check if fact exists
    const [fact] = await db.select().from(facts).where(eq(facts.id, id));
    
    if (!fact) {
      return res.status(404).json({ error: 'Fact not found' });
    }
    
    // Get all versions
    const versions = await db.select()
      .from(factVersions)
      .where(eq(factVersions.fact_id, id))
      .orderBy(factVersions.version_id, 'desc');
    
    res.json(versions);
  } catch (error) {
    console.error('Error fetching fact versions:', error);
    res.status(500).json({ error: 'Failed to fetch fact versions' });
  }
});

// Revert a fact to a previous version
factsRouter.post('/:id/revert/:versionId', async (req: Request, res: Response) => {
  try {
    const { id, versionId } = req.params;
    const { updated_by = 'system' } = req.body;
    
    // Check if fact exists
    const [fact] = await db.select().from(facts).where(eq(facts.id, id));
    
    if (!fact) {
      return res.status(404).json({ error: 'Fact not found' });
    }
    
    // Check if version exists
    const [version] = await db.select()
      .from(factVersions)
      .where(and(
        eq(factVersions.fact_id, id),
        eq(factVersions.version_id, parseInt(versionId, 10))
      ));
    
    if (!version) {
      return res.status(404).json({ error: 'Version not found' });
    }
    
    // Create a version with the current state before revert
    await db.insert(factVersions).values({
      fact_id: id,
      calculation: fact.calculation,
      user_friendly_name: fact.user_friendly_name,
      updated_at: new Date(),
      updated_by: `${updated_by} (before revert)`
    });
    
    // Update the fact with the version data
    const [updatedFact] = await db.update(facts)
      .set({
        user_friendly_name: version.user_friendly_name,
        calculation: version.calculation,
        updated_at: new Date()
      })
      .where(eq(facts.id, id))
      .returning();
    
    // Create a new version entry for the revert
    await db.insert(factVersions).values({
      fact_id: id,
      calculation: version.calculation,
      user_friendly_name: version.user_friendly_name,
      updated_at: new Date(),
      updated_by: `${updated_by} (reverted to version ${versionId})`
    });
    
    res.json(updatedFact);
  } catch (error) {
    console.error('Error reverting fact:', error);
    res.status(500).json({ error: 'Failed to revert fact' });
  }
});

// Set a fact as active
factsRouter.post('/set-active/:factId', async (req: Request, res: Response) => {
  try {
    const { factId } = req.params;
    
    // Check if fact exists
    const [fact] = await db.select().from(facts).where(eq(facts.id, factId));
    
    if (!fact) {
      return res.status(404).json({ error: 'Fact not found' });
    }
    
    // Check if active mapping already exists
    const [existingMapping] = await db.select()
      .from(activeMappings)
      .where(eq(activeMappings.fact_id, factId));
    
    if (!existingMapping) {
      // Create active mapping
      await db.insert(activeMappings).values({
        fact_id: factId,
        created_at: new Date()
      });
    }
    
    // Set the fact as active
    const [updatedFact] = await db.update(facts)
      .set({ is_active: true })
      .where(eq(facts.id, factId))
      .returning();
    
    res.json(updatedFact);
  } catch (error) {
    console.error('Error setting fact as active:', error);
    res.status(500).json({ error: 'Failed to set fact as active' });
  }
});