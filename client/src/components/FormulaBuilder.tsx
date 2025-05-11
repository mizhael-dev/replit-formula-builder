import { useState } from "react";
import { FormulaDefinition, NumericalFormulaElement } from "@/types/formula";
import FormulaBlock from "./FormulaBlock";
import CategoryFormulaBuilder from "./CategoryFormulaBuilder";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PlusIcon, SaveIcon, Trash2Icon } from "lucide-react";

interface FormulaBuilderProps {
  definition: FormulaDefinition;
  onChange: (definition: FormulaDefinition) => void;
  onSave: () => void;
  isLoading: boolean;
}

export default function FormulaBuilder({
  definition,
  onChange,
  onSave,
  isLoading
}: FormulaBuilderProps) {
  const [isUnsaved, setIsUnsaved] = useState(false);

  // Handle adding a new expression block for numerical formulas
  const handleAddExpression = () => {
    if (definition.type !== "numerical" || !definition.elements) return;

    const newElements = [...definition.elements];
    
    // Add a new expression with the result of the previous calculation as the left operand
    newElements.push({
      left: newElements.length > 0 ? "result" : "revenue",
      operator: "+",
      rightType: "fact",
      right: "cost"
    });
    
    const newDefinition = {
      ...definition,
      elements: newElements
    };
    
    onChange(newDefinition);
    setIsUnsaved(true);
  };

  // Handle changing a numerical formula element
  const handleElementChange = (index: number, element: NumericalFormulaElement) => {
    if (definition.type !== "numerical" || !definition.elements) return;

    const newElements = [...definition.elements];
    newElements[index] = element;
    
    const newDefinition = {
      ...definition,
      elements: newElements
    };
    
    onChange(newDefinition);
    setIsUnsaved(true);
  };

  // Handle deleting a numerical formula element
  const handleDeleteElement = (index: number) => {
    if (definition.type !== "numerical" || !definition.elements) return;

    const newElements = [...definition.elements];
    newElements.splice(index, 1);
    
    const newDefinition = {
      ...definition,
      elements: newElements
    };
    
    onChange(newDefinition);
    setIsUnsaved(true);
  };

  // Handle categorical formula changes
  const handleCategoricalChange = (categorical: any) => {
    const newDefinition = {
      ...definition,
      categorical
    };
    
    onChange(newDefinition);
    setIsUnsaved(true);
  };

  // Handle clearing all formula elements
  const handleClearAll = () => {
    if (definition.type === "numerical") {
      const newDefinition = {
        ...definition,
        elements: []
      };
      onChange(newDefinition);
    } else if (definition.type === "categorical") {
      const newDefinition = {
        ...definition,
        categorical: {
          condition: {
            fact: "revenue",
            operator: ">",
            value: 0
          },
          thenValue: "Profitable",
          elseValue: "Loss"
        }
      };
      onChange(newDefinition);
    }
    setIsUnsaved(true);
  };

  // Handle saving the formula
  const handleSave = () => {
    onSave();
    setIsUnsaved(false);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>Formula Builder</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="formula-builder-area border-2 border-dashed border-neutral-200 rounded-lg p-4 bg-gray-50 min-h-[200px]">
          {definition.type === "numerical" && (
            <div className="space-y-3">
              {definition.elements && definition.elements.length > 0 ? (
                definition.elements.map((element, index) => (
                  <FormulaBlock
                    key={index}
                    element={element}
                    index={index}
                    onChange={handleElementChange}
                    onDelete={handleDeleteElement}
                  />
                ))
              ) : (
                <div className="flex items-center justify-center h-32 text-neutral-500">
                  Click "Add Expression" to start building your formula
                </div>
              )}
            </div>
          )}
          
          {definition.type === "categorical" && (
            <CategoryFormulaBuilder
              categorical={definition.categorical}
              onChange={handleCategoricalChange}
            />
          )}
        </div>
        
        <div className="mt-4 flex justify-between">
          {definition.type === "numerical" && (
            <Button
              variant="outline"
              onClick={handleAddExpression}
              className="gap-1"
            >
              <PlusIcon className="h-4 w-4" /> Add Expression
            </Button>
          )}
          <div className="space-x-2">
            <Button
              variant="outline"
              onClick={handleClearAll}
              className="gap-1"
            >
              <Trash2Icon className="h-4 w-4" /> Clear All
            </Button>
            <Button
              onClick={handleSave}
              disabled={isLoading}
              className="gap-1"
            >
              <SaveIcon className="h-4 w-4" /> Save Formula
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
