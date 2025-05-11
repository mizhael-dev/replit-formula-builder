import { 
  Card, 
  CardContent, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { Formula, FormulaDefinition } from "@/types/formula";

interface FormulaSummaryProps {
  formula: Formula;
  definition: FormulaDefinition;
}

export default function FormulaSummary({ formula, definition }: FormulaSummaryProps) {
  // Format date for display
  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString();
  };

  // Generate formula text representation
  const getFormulaDefinitionText = () => {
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

  // Format aggregation method for display
  const formatAggregation = (aggregation: string) => {
    if (aggregation === "sum") return "Sum";
    if (aggregation === "weightedAverage") return "Weighted Average";
    return aggregation;
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>Formula Summary</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="space-y-3">
          <div>
            <dt className="text-sm font-medium text-neutral-600">Name</dt>
            <dd className="mt-1">{formula.name}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-neutral-600">Type</dt>
            <dd className="mt-1 capitalize">{formula.type}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-neutral-600">Aggregation</dt>
            <dd className="mt-1">{formatAggregation(formula.aggregation)}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-neutral-600">Definition</dt>
            <dd className="mt-1 text-sm bg-gray-50 p-2 rounded">
              {getFormulaDefinitionText()}
            </dd>
          </div>
          {formula.created_at && (
            <div>
              <dt className="text-sm font-medium text-neutral-600">Created</dt>
              <dd className="mt-1 text-sm text-neutral-500">{formatDate(formula.created_at)}</dd>
            </div>
          )}
          {formula.updated_at && (
            <div>
              <dt className="text-sm font-medium text-neutral-600">Last Modified</dt>
              <dd className="mt-1 text-sm text-neutral-500">{formatDate(formula.updated_at)}</dd>
            </div>
          )}
        </dl>
      </CardContent>
    </Card>
  );
}
