import { NumericalFormulaElement } from "@/types/formula";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { GripVertical, Edit2Icon, Trash2Icon } from "lucide-react";

interface FormulaBlockProps {
  element: NumericalFormulaElement;
  index: number;
  onChange: (index: number, element: NumericalFormulaElement) => void;
  onDelete: (index: number) => void;
}

export default function FormulaBlock({
  element,
  index,
  onChange,
  onDelete
}: FormulaBlockProps) {
  // List of available facts
  const facts = [
    { value: "revenue", label: "Revenue" },
    { value: "cost_total", label: "Total Cost" },
    { value: "cost_per_unit", label: "Cost Per Unit" },
    { value: "units", label: "Units" },
    { value: "price_point", label: "Price Point" },
    { value: "result", label: "Previous Result" }
  ];

  // List of available operators
  const operators = [
    { value: "+", label: "+" },
    { value: "-", label: "-" },
    { value: "*", label: "×" },
    { value: "/", label: "÷" }
  ];

  // Handler for left fact change
  const handleLeftChange = (value: string) => {
    onChange(index, { ...element, left: value });
  };

  // Handler for operator change
  const handleOperatorChange = (value: string) => {
    onChange(index, { ...element, operator: value as "+" | "-" | "*" | "/" });
  };

  // Handler for right type change
  const handleRightTypeChange = (value: string) => {
    onChange(index, { 
      ...element, 
      rightType: value as "fact" | "constant",
      // Reset the right values when changing type
      right: value === "fact" ? "revenue" : undefined,
      rightValue: value === "constant" ? 0 : undefined
    });
  };

  // Handler for right fact change
  const handleRightFactChange = (value: string) => {
    onChange(index, { ...element, right: value });
  };

  // Handler for right constant value change
  const handleRightValueChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseFloat(e.target.value);
    onChange(index, { ...element, rightValue: isNaN(value) ? 0 : value });
  };

  return (
    <div className="formula-block bg-white rounded border border-neutral-200 p-3 flex items-center hover:shadow-md transition-shadow">
      <div className="drag-handle p-1 mr-2 text-neutral-400 cursor-grab active:cursor-grabbing">
        <GripVertical className="h-5 w-5" />
      </div>
      
      <div className="flex flex-1 items-center flex-wrap gap-2">
        {/* Left fact selector */}
        <div className="flex-shrink-0">
          <Select 
            value={element.left} 
            onValueChange={handleLeftChange}
          >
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
        </div>
        
        {/* Operator selector */}
        <div className="flex-shrink-0">
          <Select 
            value={element.operator} 
            onValueChange={handleOperatorChange}
          >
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
        </div>
        
        {/* Right type selector (fact or constant) */}
        <div className="flex-shrink-0">
          <Select 
            value={element.rightType} 
            onValueChange={handleRightTypeChange}
          >
            <SelectTrigger className="w-28">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="fact">Fact</SelectItem>
              <SelectItem value="constant">Constant</SelectItem>
            </SelectContent>
          </Select>
        </div>
        
        {/* Right value - either fact selector or constant input */}
        <div className="flex-shrink-0 flex-grow md:flex-grow-0">
          {element.rightType === 'fact' ? (
            <Select 
              value={element.right} 
              onValueChange={handleRightFactChange}
            >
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
          ) : (
            <Input
              type="number"
              value={element.rightValue !== undefined ? element.rightValue : ''}
              onChange={handleRightValueChange}
              className="w-32"
              step="0.01"
            />
          )}
        </div>
      </div>
      
      <div className="ml-2 flex">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onDelete(index)}
          className="text-neutral-400 hover:text-red-500"
        >
          <Trash2Icon className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
