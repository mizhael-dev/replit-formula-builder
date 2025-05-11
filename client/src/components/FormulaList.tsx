import { Formula } from "@/types/formula";
import { Button } from "@/components/ui/button";
import { EditIcon, SearchIcon, Trash2Icon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface FormulaListProps {
  formulas: Formula[];
  selectedFormulaId: number;
  isLoading: boolean;
  onSelectFormula: (formula: Formula) => void;
  onDeleteFormula: (id: number) => void;
}

export default function FormulaList({
  formulas,
  selectedFormulaId,
  isLoading,
  onSelectFormula,
  onDeleteFormula
}: FormulaListProps) {
  if (isLoading) {
    return (
      <div className="mb-4">
        <h2 className="text-sm font-medium text-neutral-600 px-2 py-1 uppercase tracking-wider">
          Saved Formulas
        </h2>
        <ul className="mt-2 space-y-1">
          {[1, 2, 3].map((i) => (
            <li key={i} className="p-2">
              <Skeleton className="h-7 w-full" />
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="mb-4">
      <h2 className="text-sm font-medium text-neutral-600 px-2 py-1 uppercase tracking-wider">
        Saved Formulas
      </h2>
      
      <ul className="mt-2 space-y-1">
        {formulas.length > 0 ? (
          formulas.map((formula) => (
            <li 
              key={formula.id} 
              className={`p-2 hover:bg-gray-50 rounded cursor-pointer flex items-center justify-between ${
                selectedFormulaId === formula.id ? 'bg-blue-50 border-l-4 border-primary' : ''
              }`}
              onClick={() => onSelectFormula(formula)}
            >
              <span className="truncate">{formula.name}</span>
              <div className="flex space-x-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-neutral-400 hover:text-primary h-7 w-7"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectFormula(formula);
                  }}
                >
                  <EditIcon className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-neutral-400 hover:text-amber-500 h-7 w-7"
                  onClick={(e) => {
                    e.stopPropagation();
                    // View details functionality can be added here
                  }}
                >
                  <SearchIcon className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-neutral-400 hover:text-red-500 h-7 w-7"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteFormula(formula.id);
                  }}
                >
                  <Trash2Icon className="h-4 w-4" />
                </Button>
              </div>
            </li>
          ))
        ) : (
          <li className="p-4 text-center text-neutral-500">
            No formulas saved yet
          </li>
        )}
      </ul>
      
      {/* Recently viewed section */}
      {formulas.length > 0 && (
        <div className="mt-6">
          <h2 className="text-sm font-medium text-neutral-600 px-2 py-1 uppercase tracking-wider">
            Recently Viewed
          </h2>
          <ul className="mt-2 space-y-1">
            {formulas.slice(0, 2).map((formula) => (
              <li 
                key={`recent-${formula.id}`}
                className="p-2 hover:bg-gray-50 rounded cursor-pointer"
                onClick={() => onSelectFormula(formula)}
              >
                <span className="text-sm">{formula.name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
