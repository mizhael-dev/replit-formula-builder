import { FormulaDefinition, NumericalFormulaElement, CategoricalFormula } from "@/types/formula";

// Convert formula definition to a display text
export const formulaToText = (definition: FormulaDefinition): string => {
  if (definition.type === "numerical" && definition.elements) {
    return definition.elements.map((element, index) => {
      const left = index === 0 ? element.left : "result";
      const right = element.rightType === "fact" ? element.right : element.rightValue;
      return `${left} ${element.operator} ${right}`;
    }).join(" → ");
  } else if (definition.type === "categorical" && definition.categorical) {
    const { condition, thenValue, elseValue } = definition.categorical;
    return `if ${condition.fact} ${condition.operator} ${condition.value} then '${thenValue}' else '${elseValue}'`;
  }
  return "";
};

// Available facts for formula building
export const availableFacts = [
  { value: "revenue", label: "Revenue" },
  { value: "cost", label: "Cost" },
  { value: "units", label: "Units" },
  { value: "result", label: "Previous Result" }
];

// Available operators for numerical formulas
export const numericalOperators = [
  { value: "+", label: "+" },
  { value: "-", label: "-" },
  { value: "*", label: "×" },
  { value: "/", label: "÷" }
];

// Available operators for categorical formulas
export const categoricalOperators = [
  { value: ">", label: ">" },
  { value: ">=", label: ">=" },
  { value: "<", label: "<" },
  { value: "<=", label: "<=" },
  { value: "=", label: "=" },
  { value: "!=", label: "!=" }
];

// Create a default numerical formula element
export const createDefaultNumericalElement = (): NumericalFormulaElement => {
  return {
    left: "revenue",
    operator: "-",
    rightType: "fact",
    right: "cost"
  };
};

// Create a default categorical formula
export const createDefaultCategoricalFormula = (): CategoricalFormula => {
  return {
    condition: {
      fact: "revenue",
      operator: ">",
      value: 0
    },
    thenValue: "Profitable",
    elseValue: "Loss"
  };
};

// Create a new formula definition
export const createNewFormulaDefinition = (type: "numerical" | "categorical"): FormulaDefinition => {
  if (type === "numerical") {
    return {
      type: "numerical",
      elements: [createDefaultNumericalElement()],
      aggregation: "sum"
    };
  } else {
    return {
      type: "categorical",
      categorical: createDefaultCategoricalFormula(),
      aggregation: "sum"
    };
  }
};
