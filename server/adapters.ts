import { Formula, Fact, facts } from "@shared/schema";
import { db } from "./db";
import { eq, and, isNull, isNotNull } from "drizzle-orm";
import type { FormulaDefinition } from "@shared/schema";

/**
 * Convert a formula object to a fact object
 */
export function formulaToFact(formula: Formula): Partial<Fact> {
  return {
    fact_id: `formula_${formula.id}`,
    id_index: formula.id,
    internal_name: formula.name,
    user_friendly_name: formula.name,
    calculation: "", // Will be generated
    is_core: false, // Formulas are non-core facts
    is_active: true, // Set as active by default
    formula_definition: formula.definition,
    formula_type: formula.type,
    aggregation: formula.aggregation,
    created_at: new Date(Number(formula.created_at)),
    updated_at: new Date(Number(formula.updated_at))
  };
}

/**
 * Convert a fact object to a formula interface object
 */
export function factToFormula(fact: Fact): Formula {
  return {
    id: fact.id_index,
    fact_id: fact.fact_id,
    name: fact.user_friendly_name, // Use user_friendly_name instead of internal_name for display
    internal_name: fact.internal_name, // Keep internal_name available for internal use
    type: fact.formula_type || "numerical",
    definition: fact.formula_definition as FormulaDefinition,
    aggregation: fact.aggregation || "sum",
    created_at: fact.created_at.getTime().toString(),
    updated_at: fact.updated_at.getTime().toString()
  };
}

/**
 * Get all facts that represent formulas (non-core facts with formula_definition)
 */
export async function getAllFormulaFacts(): Promise<Fact[]> {
  try {
    return await db.select()
      .from(facts)
      .where(
        and(
          eq(facts.is_core, false),
          isNotNull(facts.formula_definition)
        )
      );
  } catch (error) {
    console.error('Error in getAllFormulaFacts:', error);
    return [];
  }
}

/**
 * Get a specific fact that represents a formula by ID
 */
export async function getFormulaFactById(id: number): Promise<Fact | undefined> {
  try {
    const [fact] = await db.select()
      .from(facts)
      .where(
        and(
          eq(facts.id_index, id),
          eq(facts.is_core, false),
          isNotNull(facts.formula_definition)
        )
      );
    return fact;
  } catch (error) {
    console.error(`Error in getFormulaFactById(${id}):`, error);
    return undefined;
  }
}

/**
 * Get a specific fact that represents a formula by name
 */
export async function getFormulaFactByName(name: string): Promise<Fact | undefined> {
  try {
    const [fact] = await db.select()
      .from(facts)
      .where(
        and(
          eq(facts.internal_name, name),
          eq(facts.is_core, false),
          isNotNull(facts.formula_definition)
        )
      );
    return fact;
  } catch (error) {
    console.error(`Error in getFormulaFactByName(${name}):`, error);
    return undefined;
  }
}