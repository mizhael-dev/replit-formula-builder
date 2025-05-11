import { useState } from "react";
import { 
  Card, 
  CardContent, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  Table, 
  TableHeader, 
  TableRow, 
  TableHead, 
  TableBody, 
  TableCell 
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { FormulaDefinition } from "@/types/formula";
import { ChevronDown, ChevronUp, PlayIcon } from "lucide-react";

interface ResultsPanelProps {
  testResults: any;
  isLoading: boolean;
  onTest: () => void;
  formulaName: string;
  definition: FormulaDefinition;
}

export default function ResultsPanel({
  testResults,
  isLoading,
  onTest,
  formulaName,
  definition
}: ResultsPanelProps) {
  const [showDrillDown, setShowDrillDown] = useState(false);

  // Generate formula text representation
  const getFormulaText = () => {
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

  // Format currency values
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(value);
  };

  // Toggle drill-down details
  const toggleDrillDown = () => {
    setShowDrillDown(!showDrillDown);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between py-4">
        <CardTitle>Results</CardTitle>
        <Button 
          onClick={onTest}
          disabled={isLoading}
          className="gap-1"
        >
          <PlayIcon className="h-4 w-4" /> Test Formula
        </Button>
      </CardHeader>
      
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : testResults ? (
          <div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Formula</TableHead>
                    <TableHead>Result</TableHead>
                    <TableHead className="text-right">Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell>
                      <div className="font-medium">{formulaName}</div>
                      <div className="text-xs text-neutral-500">
                        {definition.aggregation === "sum" ? "Sum of: " : "Weighted average of: "}
                        {getFormulaText()}
                      </div>
                    </TableCell>
                    <TableCell className="font-medium text-green-600">
                      {testResults.results && testResults.results[0]?.result !== undefined ? (
                        typeof testResults.results[0].result === 'number' ? 
                          formatCurrency(testResults.results[0].result) : 
                          testResults.results[0].result
                      ) : (
                        'No results'
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button 
                        variant="ghost" 
                        onClick={toggleDrillDown} 
                        className="text-primary hover:text-primary-dark"
                      >
                        {showDrillDown ? 'Hide Details' : 'View Details'}
                        {showDrillDown ? <ChevronUp className="ml-1 h-4 w-4" /> : <ChevronDown className="ml-1 h-4 w-4" />}
                      </Button>
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
            
            {/* Drill-down details */}
            {showDrillDown && testResults.drillDownDetails && (
              <div className="mt-4 p-3 border border-neutral-200 rounded-lg bg-gray-50">
                <h3 className="text-sm font-medium mb-2">Price Point Details</h3>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead>Brand</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Market</TableHead>
                        <TableHead>Week</TableHead>
                        <TableHead>Price Point</TableHead>
                        <TableHead>Units</TableHead>
                        <TableHead>Revenue</TableHead>
                        <TableHead>Cost Per Unit</TableHead>
                        <TableHead>Total Cost</TableHead>
                        <TableHead>
                          {definition.type === "numerical" ? "Formula Result" : "Formula Category"}
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {testResults.drillDownDetails.map((detail: any, index: number) => (
                        <TableRow key={index}>
                          <TableCell>{detail.product}</TableCell>
                          <TableCell>{detail.brand}</TableCell>
                          <TableCell>{detail.category}</TableCell>
                          <TableCell>{detail.market}</TableCell>
                          <TableCell>{detail.week}</TableCell>
                          <TableCell>{formatCurrency(parseFloat(detail.price_point))}</TableCell>
                          <TableCell>{parseFloat(detail.units).toFixed(2)}</TableCell>
                          <TableCell>{formatCurrency(parseFloat(detail.revenue))}</TableCell>
                          <TableCell>{formatCurrency(parseFloat(detail.cost_per_unit))}</TableCell>
                          <TableCell>{formatCurrency(parseFloat(detail.cost_total))}</TableCell>
                          <TableCell className="font-medium">
                            {definition.type === "numerical" ? (
                              formatCurrency(parseFloat(detail.formula_result))
                            ) : (
                              detail.formula_category
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                    {definition.type === "numerical" && (
                      <tfoot>
                        <TableRow className="bg-gray-50">
                          <TableCell colSpan={10} className="text-right font-medium">
                            Total:
                          </TableCell>
                          <TableCell className="font-medium">
                            {testResults.results && testResults.results[0]?.result !== undefined ? (
                              formatCurrency(testResults.results[0].result)
                            ) : (
                              'N/A'
                            )}
                          </TableCell>
                        </TableRow>
                      </tfoot>
                    )}
                  </Table>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center p-8 text-neutral-500">
            Test your formula to see results
          </div>
        )}
      </CardContent>
    </Card>
  );
}
