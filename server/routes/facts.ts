import { Router, Request, Response } from 'express';
import { storage } from '../storage';
import { db } from '../db';
import { facts, factVersions, activeMappings } from '@shared/schema';
import { and, eq, not, desc, sql, isNull } from 'drizzle-orm';

export const factsRouter = Router();

// Get all facts (core facts + latest non-core facts)
factsRouter.get('/', async (_req: Request, res: Response) => {
  try {
    // First, get all facts
    const allFacts = await db.select().from(facts);
    
    // Separate core from non-core facts
    const coreFacts = allFacts.filter(fact => fact.is_core);
    const nonCoreFacts = allFacts.filter(fact => !fact.is_core);
    
    // Group non-core facts by internal_name
    const nonCoreFactsByName: Record<string, typeof allFacts[0][]> = {};
    for (const fact of nonCoreFacts) {
      if (!nonCoreFactsByName[fact.internal_name]) {
        nonCoreFactsByName[fact.internal_name] = [];
      }
      nonCoreFactsByName[fact.internal_name].push(fact);
    }
    
    // For each non-core group, get only the latest fact (by updated_at timestamp)
    const latestNonCoreFacts = Object.values(nonCoreFactsByName).map(facts => {
      return facts.sort((a, b) => {
        return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
      })[0];
    });
    
    // Combine core facts with latest non-core facts
    const combinedFacts = [...coreFacts, ...latestNonCoreFacts];
    
    // Log for debugging
    console.log(`Returning ${combinedFacts.length} facts (${coreFacts.length} core, ${latestNonCoreFacts.length} non-core)`, 
      combinedFacts.map(f => `${f.fact_id} (${f.internal_name}) - ${f.is_core ? 'core' : 'user'}`));
    
    res.json(combinedFacts);
  } catch (error) {
    console.error('Error fetching facts:', error);
    res.status(500).json({ error: 'Failed to fetch facts' });
  }
});

// Get fact by ID
factsRouter.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const [fact] = await db.select().from(facts).where(eq(facts.fact_id, id));
    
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
    const { fact_id, internal_name, user_friendly_name, calculation, is_core } = req.body;
    
    // Validate required fields
    if (!fact_id || !internal_name || !user_friendly_name || !calculation) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    // Check if fact with same ID already exists
    const [existingFact] = await db.select({ id: facts.fact_id })
      .from(facts)
      .where(
        eq(facts.fact_id, fact_id)
      );
      
    if (existingFact) {
      return res.status(400).json({ error: 'A fact with this ID already exists' });
    }
    
    // For core facts, check if a core fact with the same internal name already exists
    if (is_core) {
      const [existingCoreFact] = await db.select({ id: facts.fact_id })
        .from(facts)
        .where(
          and(
            eq(facts.internal_name, internal_name),
            eq(facts.is_core, true)
          )
        );
        
      if (existingCoreFact) {
        return res.status(400).json({ error: 'A core fact with this internal name already exists' });
      }
    }
    
    // For non-core facts, we allow duplicates with the same internal name, as we generate new IDs
    
    // Extract the id_index from the fact_id
    const id_index = parseInt(fact_id.split('_')[0]);
    
    // Insert new fact
    const [newFact] = await db.insert(facts).values({
      fact_id: fact_id,
      id_index,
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
      fact_id: fact_id,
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
    const [existingFact] = await db.select().from(facts).where(eq(facts.fact_id, id));
    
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
      .where(eq(facts.fact_id, id))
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
    const [existingFact] = await db.select().from(facts).where(eq(facts.fact_id, id));
    
    if (!existingFact) {
      return res.status(404).json({ error: 'Fact not found' });
    }
    
    // Check if the fact is a core fact
    if (existingFact.is_core) {
      return res.status(400).json({ error: 'Cannot delete a core fact' });
    }
    
    // Check if the fact is active
    if (existingFact.is_active) {
      return res.status(400).json({ error: 'Cannot delete an active fact. Please set another fact as active first.' });
    }
    
    // Get the internal name of the fact for formula cleanup
    const internalName = existingFact.internal_name;
    
    // Get the user_friendly_name of the fact to find matching formulas
    const userFriendlyName = existingFact.user_friendly_name;
    
    // Delete related active mappings
    await db.delete(activeMappings)
      .where(eq(activeMappings.fact_id, id));
    
    // Delete related versions
    await db.delete(factVersions)
      .where(eq(factVersions.fact_id, id));
      
    // Find and delete any formula-type facts with the same name as the fact
    const formulaFacts = await db.select().from(facts)
      .where(
        and(
          eq(facts.internal_name, userFriendlyName),
          eq(facts.is_core, false),
          not(isNull(facts.formula_definition))
        )
      );
    
    // Delete these formula-type facts
    for (const formulaFact of formulaFacts) {
      console.log(`Deleting formula-type fact ${formulaFact.fact_id} associated with fact ${id}`);
      await db.delete(facts)
        .where(eq(facts.fact_id, formulaFact.fact_id));
    }
    
    // Update all formula-type facts that reference this fact
    // First, get all formula-type facts
    const allFormulas = await db.select().from(facts)
      .where(
        and(
          eq(facts.is_core, false),
          not(isNull(facts.formula_definition))
        )
      );
    
    // Process each formula to remove references to the deleted fact
    for (const formula of allFormulas) {
      let definition: any = formula.formula_definition;
      let updated = false;
      
      // Check if we need to handle this as a JSON object
      if (typeof definition === 'string') {
        definition = JSON.parse(definition);
      }
      
      // For numerical formulas
      if (definition.type === 'numerical' && Array.isArray(definition.elements)) {
        // Check each element in the formula for references to the deleted fact
        for (let i = 0; i < definition.elements.length; i++) {
          const element = definition.elements[i];
          
          // Check left side
          if (element.left === internalName || element.leftFactId === id) {
            // Remove this element or replace with a default value
            definition.elements.splice(i, 1);
            i--; // Adjust index after removal
            updated = true;
            continue;
          }
          
          // Check right side for fact references
          if (element.rightType === 'fact' && 
             (element.right === internalName || element.rightFactId === id)) {
            // Change to a constant to avoid breaking the formula
            element.rightType = 'constant';
            element.rightValue = 0;
            element.right = undefined;
            element.rightFactId = undefined;
            updated = true;
          }
        }
      }
      
      // For categorical formulas
      if (definition.type === 'categorical' && definition.categorical) {
        if (definition.categorical.fact === internalName || 
            definition.categorical.factId === id) {
          // Replace with a simple condition that's always true
          definition.categorical.fact = 'units'; // Use a core fact that should always exist
          definition.categorical.factId = '1_core_units';
          definition.categorical.operator = '>';
          definition.categorical.value = 0;
          updated = true;
        }
      }
      
      // Update the formula if changes were made
      if (updated) {
        await db.update(facts)
          .set({ 
            formula_definition: definition,
            updated_at: new Date()
          })
          .where(eq(facts.fact_id, formula.fact_id));
      }
    }
    
    // Delete the fact
    await db.delete(facts)
      .where(eq(facts.fact_id, id));
    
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
    const [fact] = await db.select().from(facts).where(eq(facts.fact_id, id));
    
    if (!fact) {
      return res.status(404).json({ error: 'Fact not found' });
    }
    
    // Get all versions
    const versions = await db.select()
      .from(factVersions)
      .where(eq(factVersions.fact_id, id))
      .orderBy(factVersions.version_id);
    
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
    const [fact] = await db.select().from(facts).where(eq(facts.fact_id, id));
    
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
      .where(eq(facts.fact_id, id))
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
    const [fact] = await db.select().from(facts).where(eq(facts.fact_id, factId));
    
    if (!fact) {
      return res.status(404).json({ error: 'Fact not found' });
    }
    
    // First, deactivate all other facts with the same internal name
    await db.update(facts)
      .set({ is_active: false })
      .where(
        and(
          eq(facts.internal_name, fact.internal_name),
          not(eq(facts.fact_id, factId))
        )
      );
    
    // Then, set this fact as active
    const [updatedFact] = await db.update(facts)
      .set({ is_active: true })
      .where(eq(facts.fact_id, factId))
      .returning();
    
    // Update the active mapping for this internal name
    await db.delete(activeMappings)
      .where(eq(activeMappings.internal_name, fact.internal_name));
      
    await db.insert(activeMappings)
      .values({
        internal_name: fact.internal_name,
        fact_id: factId,
        mapped_by: 'system'
      })
      .onConflictDoUpdate({
        target: activeMappings.internal_name,
        set: {
          fact_id: factId,
          mapped_at: new Date()
        }
      });
    
    res.json(updatedFact);
  } catch (error) {
    console.error('Error setting fact as active:', error);
    res.status(500).json({ error: 'Failed to set fact as active' });
  }
});

// Toggle fact active status (allows deactivating facts that are the only one with their internal name)
factsRouter.post('/toggle-active/:factId', async (req: Request, res: Response) => {
  try {
    const { factId } = req.params;
    
    // Check if fact exists
    const [fact] = await db.select().from(facts).where(eq(facts.fact_id, factId));
    
    if (!fact) {
      return res.status(404).json({ error: 'Fact not found' });
    }
    
    // Count how many facts exist with the same internal name
    const factsWithSameNameCount = await db.select({ 
      count: sql<number>`count(*)::int` 
    })
      .from(facts)
      .where(eq(facts.internal_name, fact.internal_name));
    
    const count = factsWithSameNameCount[0].count;
    
    // If this is a core fact and it's active, don't allow deactivation
    if (fact.is_core && fact.is_active) {
      return res.status(400).json({ 
        error: 'Cannot deactivate a core fact. Core facts must always have an active version.' 
      });
    }
    
    // If there are multiple facts with this name and this one is active, require using set-active
    // on another fact instead of allowing direct deactivation of the current one
    if (count > 1 && fact.is_active) {
      return res.status(400).json({ 
        error: 'Cannot directly deactivate this fact. Set another fact with the same internal name as active instead.' 
      });
    }
    
    // Toggle the active status
    const newActiveStatus = !fact.is_active;
    
    // Update the fact's active status
    const [updatedFact] = await db.update(facts)
      .set({ is_active: newActiveStatus })
      .where(eq(facts.fact_id, factId))
      .returning();
    
    // If activating, update the active mapping
    if (newActiveStatus) {
      await db.delete(activeMappings)
        .where(eq(activeMappings.internal_name, fact.internal_name));
        
      await db.insert(activeMappings)
        .values({
          internal_name: fact.internal_name,
          fact_id: factId,
          mapped_by: 'system'
        })
        .onConflictDoUpdate({
          target: activeMappings.internal_name,
          set: {
            fact_id: factId,
            mapped_at: new Date()
          }
        });
    } else {
      // If deactivating, remove from active mappings
      await db.delete(activeMappings)
        .where(eq(activeMappings.internal_name, fact.internal_name));
    }
    
    res.json(updatedFact);
  } catch (error) {
    console.error('Error toggling fact active status:', error);
    res.status(500).json({ error: 'Failed to toggle fact active status' });
  }
});