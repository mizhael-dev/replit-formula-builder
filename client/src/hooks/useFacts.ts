import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';

interface Fact {
  fact_id: string;
  internal_name: string;
  user_friendly_name: string;
  calculation: string;
  is_core: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface FactVersion {
  version_id: number;
  fact_id: string;
  calculation: string;
  user_friendly_name: string;
  updated_at: string;
  updated_by: string;
}

interface CreateFactInput {
  fact_id: string;
  internal_name: string;
  user_friendly_name: string;
  calculation: string;
  is_core: boolean;
}

interface UpdateFactInput {
  user_friendly_name?: string;
  calculation?: string;
  updated_by?: string;
}

export function useFacts() {
  const queryClient = useQueryClient();
  
  // Get all facts
  const { data: facts, isLoading, error } = useQuery({
    queryKey: ['/api/facts'],
    staleTime: 30000, // 30 seconds
  });
  
  // Get a single fact by ID
  const getFactById = (id: string) => {
    return useQuery({
      queryKey: ['/api/facts', id],
      staleTime: 30000,
      enabled: !!id,
    });
  };
  
  // Get fact versions
  const getFactVersions = (factId: string) => {
    return useQuery({
      queryKey: ['/api/facts', factId, 'versions'],
      staleTime: 30000,
      enabled: !!factId,
    });
  };
  
  // Get facts by internal name
  const getFactsByInternalName = (internalName: string) => {
    return useQuery({
      queryKey: ['/api/facts/by-internal-name', internalName],
      staleTime: 30000,
      enabled: !!internalName,
    });
  };
  
  // Create a new fact
  const createFactMutation = useMutation({
    mutationFn: async (fact: CreateFactInput) => {
      const res = await apiRequest('POST', '/api/facts', fact);
      return await res.json() as Fact;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/facts'] });
    },
  });
  
  // Update a fact
  const updateFactMutation = useMutation({
    mutationFn: async ({ id, fact }: { id: string; fact: UpdateFactInput }) => {
      const res = await apiRequest('PUT', `/api/facts/${id}`, fact);
      return await res.json() as Fact;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/facts'] });
      queryClient.invalidateQueries({ queryKey: ['/api/facts', variables.id] });
    },
  });
  
  // Delete a fact
  const deleteFactMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest('DELETE', `/api/facts/${id}`);
      return id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/facts'] });
    },
  });
  
  // Set a fact as active
  const setActiveFactMutation = useMutation({
    mutationFn: async (factId: string) => {
      const res = await apiRequest('POST', `/api/facts/set-active/${factId}`, {});
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/facts'] });
    },
  });
  
  // Toggle a fact's active status
  const toggleFactActiveMutation = useMutation({
    mutationFn: async (factId: string) => {
      const res = await apiRequest('POST', `/api/facts/toggle-active/${factId}`, {});
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/facts'] });
    },
  });
  
  // Revert a fact to a previous version
  const revertFactMutation = useMutation({
    mutationFn: async ({ factId, versionId, updatedBy = 'system' }: { factId: string; versionId: number; updatedBy?: string }) => {
      const res = await apiRequest('POST', `/api/facts/${factId}/revert/${versionId}`, { updated_by: updatedBy });
      return await res.json() as Fact;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/facts'] });
      queryClient.invalidateQueries({ queryKey: ['/api/facts', variables.factId] });
      queryClient.invalidateQueries({ queryKey: ['/api/facts', variables.factId, 'versions'] });
    },
  });
  
  // Helper functions that wrap the mutations
  const createFact = async (fact: CreateFactInput) => {
    return await createFactMutation.mutateAsync(fact);
  };
  
  const updateFact = async (id: string, fact: UpdateFactInput) => {
    return await updateFactMutation.mutateAsync({ id, fact });
  };
  
  const deleteFact = async (id: string) => {
    return await deleteFactMutation.mutateAsync(id);
  };
  
  const setActiveFact = async (factId: string) => {
    return await setActiveFactMutation.mutateAsync(factId);
  };
  
  const toggleFactActive = async (factId: string) => {
    return await toggleFactActiveMutation.mutateAsync(factId);
  };
  
  const revertFact = async (factId: string, versionId: number, updatedBy?: string) => {
    return await revertFactMutation.mutateAsync({ factId, versionId, updatedBy });
  };
  
  return {
    facts,
    isLoading,
    error,
    getFactById,
    getFactVersions,
    getFactsByInternalName,
    createFact,
    updateFact,
    deleteFact,
    setActiveFact,
    toggleFactActive,
    revertFact,
    // Expose mutation states as well
    isCreating: createFactMutation.isPending,
    isUpdating: updateFactMutation.isPending,
    isDeleting: deleteFactMutation.isPending,
    isSettingActive: setActiveFactMutation.isPending,
    isTogglingActive: toggleFactActiveMutation.isPending,
    isReverting: revertFactMutation.isPending,
  };
}