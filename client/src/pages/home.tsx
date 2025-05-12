import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import FormulaList from "@/components/FormulaList";
import FormulaBuilder from "@/components/FormulaBuilder";
import ResultsPanel from "@/components/ResultsPanel";
import GeneratedCodePanel from "@/components/GeneratedCodePanel";
import FormulaSummary from "@/components/FormulaSummary";
import { Formula, FormulaDefinition } from "@/types/formula";
import { useFormulas } from "@/hooks/useFormulas";
import { useFacts } from "@/hooks/useFacts";
import { Button } from "@/components/ui/button";
import { MenuIcon } from "lucide-react";
import { useLocation } from "wouter";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import FactIdSelector from "@/components/FactIdSelector";

export default function Home() {
  const { toast } = useToast();
  const [sidebarVisible, setSidebarVisible] = useState(true);
  const [currentFormula, setCurrentFormula] = useState<Formula | null>(null);
  const [editingDefinition, setEditingDefinition] = useState<FormulaDefinition | null>(null);
  const [testResults, setTestResults] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isFactDialogOpen, setIsFactDialogOpen] = useState(false);
  const [factFormState, setFactFormState] = useState({
    internal_name: '',
    user_friendly_name: '',
    is_core: false
  });
  const [location, setLocation] = useLocation();
  const [isFactIdSelectorOpen, setIsFactIdSelectorOpen] = useState(false);
  const [circularReferenceFact, setCircularReferenceFact] = useState('');
  const [pendingCalculation, setPendingCalculation] = useState('');
  const [selectedSpecificFactId, setSelectedSpecificFactId] = useState('');

  const { 
    formulas, 
    isLoading: formulasLoading, 
    createFormula,
    updateFormula,
    deleteFormula,
    testFormula
  } = useFormulas();
  
  const {
    facts: existingFacts,
    createFact,
    updateFact,
    setActiveFact,
    isCreating: isCreatingFact,
    isUpdating: isUpdatingFact,
    isSettingActive: isSettingActiveFact
  } = useFacts();
  
  // Check if we need to open the fact creation dialog
  useEffect(() => {
    if (location.includes('createFact=true')) {
      setIsFactDialogOpen(true);
      
      // Clear the URL parameter
      const baseUrl = location.split('?')[0];
      setLocation(baseUrl, { replace: true });
    }
  }, [location, setLocation]);

  // Handle creating a new formula
  const handleNewFormula = () => {
    // Open the fact creation dialog
    setFactFormState({
      internal_name: '',
      user_friendly_name: '',
      is_core: false
    });
    setIsFactDialogOpen(true);
  };
  
  // Handle fact dialog close
  const handleFactDialogClose = () => {
    setIsFactDialogOpen(false);
  };
  
  // Used to store the fact ID for the formula being created
  const [createdFactId, setCreatedFactId] = useState<string | null>(null);

  // Handle fact form submission
  const handleFactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate form inputs
    if (!factFormState.internal_name || !factFormState.user_friendly_name) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }
    
    setIsLoading(true);
    
    try {
      // Check if there are any facts with the same internal name
      const factsWithSameName = existingFacts 
        ? (existingFacts as any[]).filter(fact => fact.internal_name === factFormState.internal_name) 
        : [];
      
      let factId;
      
      if (factsWithSameName.length > 0 && factFormState.is_core) {
        // If it's a core fact and a fact with the same name exists, use the existing core fact
        const existingCoreFact = factsWithSameName.find(fact => fact.is_core);
        if (existingCoreFact) {
          factId = existingCoreFact.id;
          
          // Update the fact with new name (if different)
          if (existingCoreFact.user_friendly_name !== factFormState.user_friendly_name) {
            await updateFact(factId, {
              user_friendly_name: factFormState.user_friendly_name
            });
          }
          
          // Show a message that we're using an existing fact
          toast({
            title: "Using existing core fact",
            description: `A core fact with internal name "${factFormState.internal_name}" already exists. Using the existing fact.`
          });
        } else {
          // For some reason there's no core fact with this name (shouldn't happen often)
          // Create a new core fact with this name
          const nextId = Math.max(
            0, 
            ...(formulas?.map(f => parseInt(f.id.toString())) || [0]),
            ...factsWithSameName.map(f => parseInt(f.id_index || f.id.split('_')[0]))
          ) + 1;
          
          factId = `${nextId}_core_${factFormState.internal_name}`;
          
          // Create the fact in the database
          const initialCalculation = "SELECT units FROM sales_data"; // Default calculation
          
          await createFact({
            fact_id: factId,
            internal_name: factFormState.internal_name,
            user_friendly_name: factFormState.user_friendly_name,
            calculation: initialCalculation,
            is_core: true
          });
          
          toast({
            title: "Success",
            description: `Core fact "${factFormState.user_friendly_name}" created successfully`,
          });
        }
      } else if (factsWithSameName.length > 0 && !factFormState.is_core) {
        // For non-core facts with a duplicate internal name, create a new edited version
        // Find the highest ID index among existing facts with this name
        const maxIdIndex = Math.max(
          ...factsWithSameName.map(f => parseInt(f.id_index || f.id.split('_')[0])),
          ...((formulas?.map(f => parseInt(f.id.toString())) || [0]))
        );
        
        // Create a new edited fact with incrementing ID
        const nextIdIndex = maxIdIndex + 1;
        factId = `${nextIdIndex}_edited_${factFormState.internal_name}`;
        
        // Create the fact in the database
        const initialCalculation = "SELECT units FROM sales_data"; // Default calculation
        
        await createFact({
          fact_id: factId,
          internal_name: factFormState.internal_name,
          user_friendly_name: factFormState.user_friendly_name,
          calculation: initialCalculation,
          is_core: false
        });
        
        toast({
          title: "Success",
          description: `Added new fact "${factFormState.user_friendly_name}" and made it active`,
        });
      } else {
        // No existing fact with this name, create a new one
        const nextId = Math.max(0, ...(formulas?.map(f => parseInt(f.id.toString())) || [0])) + 1;
        const factType = factFormState.is_core ? 'core' : 'edited';
        factId = `${nextId}_${factType}_${factFormState.internal_name}`;
        
        // Create the fact in the database
        const initialCalculation = "SELECT units FROM sales_data"; // Default calculation
        
        await createFact({
          fact_id: factId,
          internal_name: factFormState.internal_name,
          user_friendly_name: factFormState.user_friendly_name,
          calculation: initialCalculation,
          is_core: factFormState.is_core
        });
        
        toast({
          title: "Success",
          description: `Fact "${factFormState.user_friendly_name}" created successfully`,
        });
      }
      
      // Store the fact ID for later use in handleSaveFormula
      setCreatedFactId(factId);
      
      // Set the fact as active (whether existing or new)
      await setActiveFact(factId);
      
      // Create the new formula with fact information
      // We'll combine the formula and fact creation to ensure consistency
      // Note: Adding fact_id and using type assertion to bypass TypeScript issues
      const newFormula = {
        id: 0, // Will be set by the server
        fact_id: factId, // This is required by the Formula type but causes TypeScript errors
        name: factFormState.user_friendly_name,
        type: "numerical",
        definition: {
          type: "numerical",
          elements: [{
            left: "revenue",
            operator: "-",
            rightType: "fact",
            right: "cost_total"
          }],
          aggregation: "sum"
        },
        aggregation: "sum",
        created_at: String(Date.now()),
        updated_at: String(Date.now())
      } as Formula; // Force TypeScript to accept this
      
      // Create a payload for the backend that includes internal_name
      const formulaPayload = {
        ...newFormula,
        // Make sure we use the correct internal_name from factFormState
        internal_name: factFormState.internal_name // Pass internal_name separately
      };
      
      // Set the formula as current
      setCurrentFormula(newFormula);
      
      // When we actually create/save the formula, use this payload instead
      // This ensures we pass the internal_name to the server
      (newFormula as any).internal_name = factFormState.internal_name;
      
      setEditingDefinition(newFormula.definition as FormulaDefinition);
      
      // We need to pass the formulaPayload to any further operations
      // that might create a formula, like handleSaveFormula
      setTestResults(null);
    } catch (error) {
      console.error("Error creating fact:", error);
      toast({
        title: "Error",
        description: `Failed to create fact: ${(error as Error).message}`,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
      setIsFactDialogOpen(false);
    }
  };

  // Handle selecting a formula
  const handleSelectFormula = (formula: Formula) => {
    setCurrentFormula(formula);
    setEditingDefinition(formula.definition as FormulaDefinition);
    setTestResults(null);
  };

  // Handle saving a formula
  const handleSaveFormula = async () => {
    if (!currentFormula || !editingDefinition) return;

    setIsLoading(true);
    try {
      // Ensure timestamps are strings for consistency
      // Add internal_name if we have it from factFormState
      const formulaToSave = {
        ...currentFormula,
        definition: editingDefinition,
        aggregation: editingDefinition.aggregation,
        created_at: typeof currentFormula.created_at === 'number' 
          ? String(currentFormula.created_at) 
          : currentFormula.created_at,
        updated_at: String(Date.now()),
        // Pass internal_name if available to ensure consistency
        internal_name: factFormState?.internal_name
      };

      console.log("Saving formula:", JSON.stringify(formulaToSave, null, 2));

      let savedFormula;
      if (currentFormula.id === 0) {
        // Create new formula - use type assertion to bypass TypeScript errors
        savedFormula = await createFormula(formulaToSave as any);
        
        // Check if we need to update the fact record
        if (createdFactId) {
          // Create SQL calculation based on the formula definition
          let calculation = "";
          
          if (editingDefinition.type === "numerical") {
            // Convert numerical formula to SQL
            calculation = `SELECT `;
            const elements = editingDefinition.elements || [];
            
            if (elements.length === 0) {
              calculation += `0 AS result FROM sales_data`;
            } else {
              // Build the calculation expression
              const expressionParts = elements.map((element) => {
                // Check for circular reference - if the left fact is the same as the new fact's internal name
                if (element.left === factFormState.internal_name && !element.leftFactId) {
                  // We'll need to handle this circular reference
                  setCircularReferenceFact(factFormState.internal_name);
                  setPendingCalculation(calculation);
                  setIsFactIdSelectorOpen(true);
                  return ''; // This will be replaced once the user selects a specific fact
                }
                
                // Use specific fact ID if available, otherwise use the internal name
                const leftPart = element.leftFactId || element.left;
                const operator = element.operator;
                
                let rightPart;
                if (element.rightType === 'fact') {
                  // Check for circular reference in the right side too
                  if (element.right === factFormState.internal_name && !element.rightFactId) {
                    setCircularReferenceFact(factFormState.internal_name);
                    setPendingCalculation(calculation);
                    setIsFactIdSelectorOpen(true);
                    return ''; // This will be replaced once the user selects a specific fact
                  }
                  rightPart = element.rightFactId || element.right;
                } else {
                  // Make sure to convert the rightValue to a string and handle undefined/null
                  rightPart = element.rightValue !== undefined && element.rightValue !== null 
                    ? element.rightValue.toString() 
                    : '0';
                }
                
                return `${leftPart} ${operator} ${rightPart}`;
              });
              
              // If we detected a circular reference, wait for the user to select a specific fact
              if (isFactIdSelectorOpen) {
                return; // Stop processing and wait for user input
              }
              
              // For numerical formulas, we need to apply the appropriate aggregation
              // When there's a multiplication (revenue * 1000), we need to ensure SUM is applied properly
              if (expressionParts.length === 1 && expressionParts[0].includes('*') && 
                  (expressionParts[0].startsWith('revenue') || expressionParts[0].includes('units'))) {
                // Special handling for core column multiplier like revenue * 1000
                const parts = expressionParts[0].split('*').map(p => p.trim());
                if (parts.length === 2) {
                  const column = parts[0];
                  const multiplier = parts[1];
                  calculation += `SUM(${column}) * ${multiplier} AS result FROM sales_data`;
                  console.log(`Generated special calculation for multiplier: ${calculation}`);
                } else {
                  calculation += `SUM(${expressionParts.join(' ')}) AS result FROM sales_data`;
                }
              } else if (expressionParts.length > 0) {
                // Standard case - wrap the entire expression in aggregation
                // Check if any of the operands are core facts that need SUMs
                let needsAggregation = false;
                const coreColumns = ['units', 'revenue', 'cost_total'];
                
                for (const element of editingDefinition.elements || []) {
                  if (coreColumns.includes(element.left) || 
                     (element.rightType === 'fact' && element.right && coreColumns.includes(element.right))) {
                    needsAggregation = true;
                    break;
                  }
                }
                
                if (needsAggregation) {
                  // If core columns are involved, we need to apply SUM
                  calculation += `SUM(${expressionParts.join(' ')}) AS result FROM sales_data`;
                  console.log(`Generated aggregated calculation: ${calculation}`);
                } else {
                  calculation += `${expressionParts.join(' ')} AS result FROM sales_data`;
                }
              } else {
                // Empty expression parts - use a default
                calculation += `0 AS result FROM sales_data`;
                console.error("Empty calculation detected, using fallback");
              }
            }
          } else if (editingDefinition.type === "categorical") {
            // Convert categorical formula to SQL
            const categorical = editingDefinition.categorical;
            if (categorical) {
              // Check for circular reference in categorical condition
              if (categorical.condition?.fact === factFormState.internal_name && !categorical.condition?.factId) {
                // We'll need to handle this circular reference
                setCircularReferenceFact(factFormState.internal_name);
                setPendingCalculation(calculation);
                setIsFactIdSelectorOpen(true);
                return; // Stop processing and wait for user input
              }

              // Use specific fact ID if available, otherwise use the internal name
              const factRef = categorical.condition?.factId || categorical.condition?.fact || 'units';
              calculation = `SELECT CASE WHEN ${factRef} ${categorical.condition?.operator || '>'} ${categorical.condition?.value || 0} THEN '${categorical.thenValue || 'Yes'}' ELSE '${categorical.elseValue || 'No'}' END AS result FROM sales_data`;
            } else {
              calculation = `SELECT 'Unknown' AS result FROM sales_data`;
            }
          }
          
          // Log and update the fact with the new calculation
          console.log(`Updating fact ${createdFactId} with calculation:`, calculation);
          
          // Validate calculation isn't empty
          if (!calculation || calculation === 'SELECT  AS result FROM sales_data') {
            console.error('Empty calculation detected, using fallback');
            if (editingDefinition.type === 'numerical' && editingDefinition.elements?.length === 1) {
              const element = editingDefinition.elements[0];
              if (element.rightType === 'constant' && element.operator === '*') {
                calculation = `SELECT SUM(${element.left}) * ${element.rightValue} AS result FROM sales_data`;
                console.log('Applied fallback calculation:', calculation);
              }
            }
          }
          
          await updateFact(createdFactId, {
            calculation,
            user_friendly_name: currentFormula.name
          });
          
          // Set the fact as active
          await setActiveFact(createdFactId);
        }
        
        toast({
          title: "Formula created",
          description: `Formula "${savedFormula.name}" has been created.`,
        });
      } else {
        // Update existing formula
        // Remove the internal_name property to avoid changing it during updates
        const { internal_name, ...updatePayload } = formulaToSave;
        console.log("Updating formula with payload:", JSON.stringify(updatePayload, null, 2));
        savedFormula = await updateFormula(currentFormula.id, updatePayload as any);
        toast({
          title: "Formula updated",
          description: `Formula "${savedFormula.name}" has been updated.`,
        });
      }

      setCurrentFormula(savedFormula);
      
      // Reset the created fact ID after successfully saving
      setCreatedFactId(null);
    } catch (error) {
      console.error("Error saving formula:", error);
      toast({
        title: "Error",
        description: `Failed to save formula: ${(error as Error).message}`,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Handle deleting a formula
  const handleDeleteFormula = async (id: number) => {
    if (window.confirm("Are you sure you want to delete this formula?")) {
      try {
        await deleteFormula(id);
        toast({
          title: "Formula deleted",
          description: "The formula has been deleted.",
        });
        
        // Clear current formula if it was deleted
        if (currentFormula && currentFormula.id === id) {
          setCurrentFormula(null);
          setEditingDefinition(null);
          setTestResults(null);
        }
      } catch (error) {
        toast({
          title: "Error",
          description: `Failed to delete formula: ${(error as Error).message}`,
          variant: "destructive",
        });
      }
    }
  };

  // Handle testing a formula
  // Handle specific fact ID selection for circular reference resolution
  const handleFactIdSelected = (factId: string) => {
    setSelectedSpecificFactId(factId);
    setIsFactIdSelectorOpen(false);
    
    // Continue with the formula saving process
    if (currentFormula && editingDefinition && pendingCalculation && createdFactId) {
      let updatedDefinition;
      
      // Handle different formula types
      if (editingDefinition.type === 'numerical') {
        // For numerical formulas, update the elements to use specific fact IDs
        const updatedElements = editingDefinition.elements?.map(element => {
          if (element.left === circularReferenceFact) {
            return {
              ...element,
              leftFactId: factId
            };
          }
          if (element.rightType === 'fact' && element.right === circularReferenceFact) {
            return {
              ...element,
              rightFactId: factId
            };
          }
          return element;
        });
        
        // Update the definition with the resolved references
        updatedDefinition = {
          ...editingDefinition,
          elements: updatedElements
        };
      } else if (editingDefinition.type === 'categorical' && editingDefinition.categorical) {
        // For categorical formulas, update the condition to use specific fact ID
        if (editingDefinition.categorical.condition.fact === circularReferenceFact) {
          const updatedCategorical = {
            ...editingDefinition.categorical,
            condition: {
              ...editingDefinition.categorical.condition,
              factId: factId
            }
          };
          
          updatedDefinition = {
            ...editingDefinition,
            categorical: updatedCategorical
          };
        } else {
          updatedDefinition = editingDefinition;
        }
      } else {
        updatedDefinition = editingDefinition;
      }
      
      setEditingDefinition(updatedDefinition);
      
      // Rebuild the calculation with the specific fact ID
      let calculation = pendingCalculation;
      
      if (updatedDefinition.type === "numerical" && updatedDefinition.elements) {
        calculation = "SELECT ";
        const expressionParts = updatedDefinition.elements.map((element) => {
          const leftPart = element.leftFactId || element.left;
          const operator = element.operator;
          const rightPart = element.rightType === 'fact' 
            ? (element.rightFactId || element.right)
            : element.rightValue;
          
          return `${leftPart} ${operator} ${rightPart}`;
        });
        
        calculation += `${expressionParts.join(' + ')} AS result FROM sales_data`;
      } else if (updatedDefinition.type === "categorical" && updatedDefinition.categorical) {
        const categorical = updatedDefinition.categorical;
        const factRef = categorical.condition?.factId || categorical.condition?.fact || 'units';
        calculation = `SELECT CASE WHEN ${factRef} ${categorical.condition?.operator || '>'} ${categorical.condition?.value || 0} THEN '${categorical.thenValue || 'Yes'}' ELSE '${categorical.elseValue || 'No'}' END AS result FROM sales_data`;
      }
      
      // Finish the fact update process
      (async () => {
        try {
          await updateFact(createdFactId, {
            calculation,
            user_friendly_name: currentFormula.name
          });
          
          // Set the fact as active
          await setActiveFact(createdFactId);
          
          toast({
            title: "Fact updated",
            description: `Fact calculation has been updated with a specific reference to avoid circular dependencies.`
          });
          
        } catch (error) {
          toast({
            title: "Error",
            description: `Failed to update fact with specific reference: ${(error as Error).message}`,
            variant: "destructive"
          });
        }
      })();
    }
  };

  const handleTestFormula = async () => {
    if (!currentFormula || !editingDefinition) return;

    setIsLoading(true);
    try {
      const results = await testFormula(currentFormula.name, editingDefinition);
      setTestResults(results);
      toast({
        title: "Formula tested",
        description: "The formula has been tested successfully.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to test formula: ${(error as Error).message}`,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Handle formula definition changes
  const handleFormulaChange = (definition: FormulaDefinition) => {
    setEditingDefinition(definition);
    if (currentFormula) {
      setCurrentFormula({
        ...currentFormula,
        type: definition.type,
        definition,
        aggregation: definition.aggregation
      });
    }
  };
  
  // Handle formula name change
  const handleNameChange = (name: string) => {
    if (currentFormula) {
      setCurrentFormula({
        ...currentFormula,
        name
      });
    }
  };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Fact ID Selector Dialog for circular reference resolution */}
      <FactIdSelector
        open={isFactIdSelectorOpen}
        onClose={() => setIsFactIdSelectorOpen(false)}
        factName={circularReferenceFact}
        onSelect={handleFactIdSelected}
      />
      
      {/* Fact Creation Dialog */}
      <Dialog open={isFactDialogOpen} onOpenChange={setIsFactDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Fact</DialogTitle>
            <DialogDescription>
              Enter the details for your new fact. The ID will be generated automatically.
            </DialogDescription>
          </DialogHeader>
          
          <form onSubmit={handleFactSubmit}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="internal_name" className="text-right">
                  Internal Name
                </Label>
                <Input
                  id="internal_name"
                  value={factFormState.internal_name}
                  onChange={(e) => setFactFormState({...factFormState, internal_name: e.target.value})}
                  className="col-span-3"
                  required
                  placeholder="e.g. revenue_per_unit"
                />
              </div>
              
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="user_friendly_name" className="text-right">
                  Display Name
                </Label>
                <Input
                  id="user_friendly_name"
                  value={factFormState.user_friendly_name}
                  onChange={(e) => setFactFormState({...factFormState, user_friendly_name: e.target.value})}
                  className="col-span-3"
                  required
                  placeholder="e.g. Revenue Per Unit"
                />
              </div>
              
              <div className="grid grid-cols-4 items-center gap-4">
                <div className="text-right">
                  <Label htmlFor="is_core" className="mr-2">
                    Core Fact
                  </Label>
                </div>
                <div className="col-span-3">
                  <Checkbox
                    id="is_core"
                    checked={factFormState.is_core}
                    onCheckedChange={(checked) => 
                      setFactFormState({...factFormState, is_core: checked === true})
                    }
                  />
                  <Label htmlFor="is_core" className="ml-2">
                    Mark as core fact
                  </Label>
                </div>
              </div>
            </div>
            
            <DialogFooter>
              <Button 
                type="button" 
                variant="outline" 
                onClick={handleFactDialogClose}
              >
                Cancel
              </Button>
              <Button type="submit">
                Create Formula
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      
      {/* Sidebar */}
      <div className={`${sidebarVisible ? 'w-64' : 'w-0 hidden'} bg-white shadow-md md:block transition-all duration-300`}>
        <div className="p-4 border-b">
          <h1 className="text-xl font-medium text-primary">Formula Builder</h1>
        </div>
        <nav className="p-2">
          <div className="p-2 mb-2">
            <Button 
              className="w-full bg-primary text-white flex items-center justify-center"
              onClick={handleNewFormula}
            >
              <span className="mr-1">+</span> New Formula
            </Button>
          </div>
          
          <FormulaList 
            formulas={formulas || []} 
            onSelectFormula={handleSelectFormula}
            onDeleteFormula={handleDeleteFormula}
            selectedFormulaId={currentFormula?.id || 0}
            isLoading={formulasLoading}
          />
        </nav>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top navigation */}
        <header className="bg-white shadow-sm z-10">
          <div className="flex justify-between items-center px-4 py-3">
            <div className="flex items-center md:hidden">
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => setSidebarVisible(!sidebarVisible)}
              >
                <MenuIcon className="h-5 w-5" />
              </Button>
              <h1 className="text-xl font-medium text-primary ml-2">Formula Builder</h1>
            </div>
            <div className="hidden md:block">
              <div className="text-sm breadcrumbs text-neutral-500">
                Home / Formula Builder 
                {currentFormula && <span className="text-neutral-900"> / {currentFormula.name}</span>}
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Button variant="outline" size="sm">Help</Button>
              <Button 
                size="sm" 
                onClick={handleTestFormula}
                disabled={!currentFormula || isLoading}
              >
                Run Query
              </Button>
            </div>
          </div>
          
          {currentFormula && (
            <div className="px-4 py-2 border-t border-neutral-200 bg-gray-50">
              <div className="flex flex-wrap items-center gap-4">
                <div className="w-64">
                  <label className="text-sm text-neutral-600 mb-1 block">Formula Name</label>
                  <input 
                    type="text" 
                    value={currentFormula.name} 
                    onChange={(e) => handleNameChange(e.target.value)}
                    className="w-full px-3 py-2 border border-neutral-200 rounded focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary" 
                  />
                </div>
                <div>
                  <label className="text-sm text-neutral-600 mb-1 block">Formula Type</label>
                  <select 
                    className="px-3 py-2 border border-neutral-200 rounded focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                    value={editingDefinition?.type}
                    onChange={(e) => handleFormulaChange({
                      ...editingDefinition!,
                      type: e.target.value as "numerical" | "categorical"
                    })}
                  >
                    <option value="numerical">Numerical</option>
                    <option value="categorical">Categorical</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm text-neutral-600 mb-1 block">Aggregation</label>
                  <select 
                    className="px-3 py-2 border border-neutral-200 rounded focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                    value={editingDefinition?.aggregation}
                    onChange={(e) => handleFormulaChange({
                      ...editingDefinition!,
                      aggregation: e.target.value as "sum" | "weightedAverage"
                    })}
                  >
                    <option value="sum">Sum</option>
                    <option value="weightedAverage">Weighted Average</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </header>

        {/* Main content area */}
        <main className="flex-1 overflow-y-auto p-4 bg-gray-50">
          {currentFormula && editingDefinition ? (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
              {/* Left column - Formula Builder */}
              <div className="xl:col-span-2 space-y-4">
                <FormulaBuilder 
                  definition={editingDefinition}
                  onChange={handleFormulaChange}
                  onSave={handleSaveFormula}
                  isLoading={isLoading}
                />
                
                <ResultsPanel 
                  testResults={testResults}
                  isLoading={isLoading}
                  onTest={handleTestFormula}
                  formulaName={currentFormula.name}
                  definition={editingDefinition}
                />
              </div>
              
              {/* Right column - Generated Code */}
              <div className="space-y-4">
                <GeneratedCodePanel 
                  sqlQuery={testResults?.sqlQuery || ""}
                  scalaCode={testResults?.scalaCode || ""}
                  isLoading={isLoading}
                />
                
                <FormulaSummary 
                  formula={currentFormula}
                  definition={editingDefinition}
                />
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-center p-10 bg-white rounded-lg shadow-sm max-w-md mx-auto">
                <h2 className="text-xl font-semibold mb-4">Welcome to Formula Builder</h2>
                <p className="text-neutral-600 mb-6">
                  Create and manage formulas for your sales data analysis.
                </p>
                <Button onClick={handleNewFormula}>
                  <span className="mr-1">+</span> Create New Formula
                </Button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
