// Formula types
export interface NumericalFormulaElement {
  left: string;
  operator: "+" | "-" | "*" | "/";
  rightType: "fact" | "constant";
  right?: string;
  rightValue?: number;
}

export interface CategoricalFormula {
  condition: {
    fact: string;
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
  name: string;
  type: string;
  definition: FormulaDefinition | any;
  aggregation: string;
  created_at: string | number;
  updated_at: string | number;
}
