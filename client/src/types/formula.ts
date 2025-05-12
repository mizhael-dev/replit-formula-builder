// Formula types
export interface NumericalFormulaElement {
  left: string;
  leftFactId?: string; // Specific fact ID for the left side to prevent circular references
  operator: "+" | "-" | "*" | "/";
  rightType: "fact" | "constant";
  right?: string;
  rightFactId?: string; // Specific fact ID for the right side to prevent circular references
  rightValue?: number;
}

export interface CategoricalFormula {
  condition: {
    fact: string;
    factId?: string; // Specific fact ID to prevent circular references
    operator: ">" | ">=" | "<" | "<=" | "=" | "!=";
    value: number;
  };
  thenValue: string;
  elseValue: string;
}

export interface FormulaDefinition {
  type: "numerical" | "categorical";
  elements?: NumericalFormulaElement[];
  categorical?: CategoricalFormula;
  aggregation: "sum" | "weightedAverage";
}

export interface Formula {
  id: number;
  fact_id: string;
  name: string;
  internal_name?: string; // For referencing the fact
  type: string;
  definition: FormulaDefinition | any;
  aggregation: string;
  created_at: string | number;
  updated_at: string | number;
}
