import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Formula, FormulaDefinition } from "@/types/formula";

export function useFormulas() {
  // Fetch all formulas
  const { data: formulas, isLoading, error } = useQuery<Formula[]>({
    queryKey: ['/api/formulas'],
    staleTime: 30000, // 30 seconds
  });

  // Create a new formula
  const createFormulaMutation = useMutation({
    mutationFn: async (formula: Omit<Formula, 'id'>) => {
      // Ensure the formula definition is properly structured
      const payload = {
        ...formula,
        created_at: String(formula.created_at),
        updated_at: String(formula.updated_at)
      };
      console.log('Creating formula with payload:', JSON.stringify(payload, null, 2));
      
      try {
        const res = await apiRequest('POST', '/api/formulas', payload);
        if (!res.ok) {
          const errorData = await res.json();
          console.error('Formula creation error:', errorData);
          throw new Error(errorData.message || 'Failed to create formula');
        }
        return await res.json() as Formula;
      } catch (error) {
        console.error('Error in createFormulaMutation:', error);
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/formulas'] });
    },
  });

  // Update an existing formula
  const updateFormulaMutation = useMutation({
    mutationFn: async ({ id, formula }: { id: number; formula: Partial<Formula> }) => {
      // Ensure timestamps are strings
      const payload = {
        ...formula,
        updated_at: String(formula.updated_at || Date.now()),
        created_at: formula.created_at ? String(formula.created_at) : undefined
      };
      console.log('Updating formula with payload:', JSON.stringify(payload, null, 2));
      
      try {
        const res = await apiRequest('PUT', `/api/formulas/${id}`, payload);
        if (!res.ok) {
          const errorData = await res.json();
          console.error('Formula update error:', errorData);
          throw new Error(errorData.message || 'Failed to update formula');
        }
        return await res.json() as Formula;
      } catch (error) {
        console.error('Error in updateFormulaMutation:', error);
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/formulas'] });
    },
  });

  // Delete a formula
  const deleteFormulaMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('DELETE', `/api/formulas/${id}`);
      return id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/formulas'] });
    },
  });

  // Test a formula
  const testFormulaMutation = useMutation({
    mutationFn: async ({ name, definition }: { name: string; definition: FormulaDefinition }) => {
      const res = await apiRequest('POST', '/api/test-formula', { name, definition });
      return await res.json();
    },
  });

  // Create formula with appropriate data
  const createFormula = async (formula: Omit<Formula, 'id'>) => {
    return await createFormulaMutation.mutateAsync(formula);
  };

  // Update formula with appropriate data
  const updateFormula = async (id: number, formula: Partial<Formula>) => {
    return await updateFormulaMutation.mutateAsync({ id, formula });
  };

  // Delete formula
  const deleteFormula = async (id: number) => {
    return await deleteFormulaMutation.mutateAsync(id);
  };

  // Test formula
  const testFormula = async (name: string, definition: FormulaDefinition) => {
    return await testFormulaMutation.mutateAsync({ name, definition });
  };

  return {
    formulas,
    isLoading: isLoading || createFormulaMutation.isPending || updateFormulaMutation.isPending || deleteFormulaMutation.isPending,
    error,
    createFormula,
    updateFormula,
    deleteFormula,
    testFormula,
    isTestingFormula: testFormulaMutation.isPending,
  };
}
