import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CategoricalFormula } from "@/types/formula";

interface CategoryFormulaBuilderProps {
  categorical?: CategoricalFormula;
  onChange: (categorical: CategoricalFormula) => void;
}

export default function CategoryFormulaBuilder({
  categorical,
  onChange
}: CategoryFormulaBuilderProps) {
  // Initialize with default values if not provided
  const formula = categorical || {
    condition: {
      fact: "revenue",
      operator: ">",
      value: 0
    },
    thenValue: "Profitable",
    elseValue: "Loss"
  };

  // List of available facts
  const facts = [
    { value: "revenue", label: "Revenue" },
    { value: "cost_total", label: "Total Cost" },
    { value: "cost_per_unit", label: "Cost Per Unit" },
    { value: "units", label: "Units" },
    { value: "price_point", label: "Price Point" },
    { value: "adjusted_profit", label: "Adjusted Profit" }
  ];

  // List of available operators
  const operators = [
    { value: ">", label: ">" },
    { value: ">=", label: ">=" },
    { value: "<", label: "<" },
    { value: "<=", label: "<=" },
    { value: "=", label: "=" },
    { value: "!=", label: "!=" }
  ];

  // Handler for fact change
  const handleFactChange = (value: string) => {
    onChange({
      ...formula,
      condition: {
        ...formula.condition,
        fact: value
      }
    });
  };

  // Handler for operator change
  const handleOperatorChange = (value: string) => {
    onChange({
      ...formula,
      condition: {
        ...formula.condition,
        operator: value as ">" | ">=" | "<" | "<=" | "=" | "!="
      }
    });
  };

  // Handler for value change
  const handleValueChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseFloat(e.target.value);
    onChange({
      ...formula,
      condition: {
        ...formula.condition,
        value: isNaN(value) ? 0 : value
      }
    });
  };

  // Handler for then value change
  const handleThenValueChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange({
      ...formula,
      thenValue: e.target.value
    });
  };

  // Handler for else value change
  const handleElseValueChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange({
      ...formula,
      elseValue: e.target.value
    });
  };

  return (
    <div className="formula-block bg-white rounded border border-neutral-200 p-4">
      <div className="mb-4">
        <Label className="text-sm font-medium mb-2 block">Condition</Label>
        <div className="flex flex-wrap items-center gap-2 mt-1">
          <Select value={formula.condition.fact} onValueChange={handleFactChange}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Select fact" />
            </SelectTrigger>
            <SelectContent>
              {facts.map(fact => (
                <SelectItem key={fact.value} value={fact.value}>
                  {fact.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          <Select value={formula.condition.operator} onValueChange={handleOperatorChange}>
            <SelectTrigger className="w-16">
              <SelectValue placeholder="Op" />
            </SelectTrigger>
            <SelectContent>
              {operators.map(op => (
                <SelectItem key={op.value} value={op.value}>
                  {op.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          <Input
            type="number"
            value={formula.condition.value}
            onChange={handleValueChange}
            className="w-32"
            step="0.01"
          />
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label className="text-sm font-medium mb-2 block">Then</Label>
          <Input
            type="text"
            value={formula.thenValue}
            onChange={handleThenValueChange}
            className="w-full"
          />
        </div>
        <div>
          <Label className="text-sm font-medium mb-2 block">Else</Label>
          <Input
            type="text"
            value={formula.elseValue}
            onChange={handleElseValueChange}
            className="w-full"
          />
        </div>
      </div>
    </div>
  );
}
