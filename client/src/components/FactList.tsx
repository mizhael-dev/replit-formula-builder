import React, { useState } from 'react';
import { useFacts } from '@/hooks/useFacts';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription
} from '@/components/ui/dialog';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { PencilIcon, HistoryIcon, TrashIcon, CheckIcon, StarIcon, PowerIcon } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useLocation } from 'wouter';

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

interface FactListProps {
  onViewVersions: (factId: string) => void;
}

export default function FactList({ onViewVersions }: FactListProps) {
  const { toast } = useToast();
  const [filterText, setFilterText] = useState('');
  const [, navigate] = useLocation();
  const { 
    facts, 
    isLoading, 
    error, 
    createFact, 
    updateFact, 
    deleteFact,
    setActiveFact,
    toggleFactActive,
    isCreating,
    isUpdating,
    isDeleting,
    isSettingActive,
    isTogglingActive
  } = useFacts();
  
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedFact, setSelectedFact] = useState<Fact | null>(null);
  
  // Form state
  const [formState, setFormState] = useState({
    fact_id: '',
    internal_name: '',
    user_friendly_name: '',
    calculation: '',
    is_core: false
  });
  
  // Reset form when dialog closes
  const resetForm = () => {
    setFormState({
      fact_id: '',
      internal_name: '',
      user_friendly_name: '',
      calculation: '',
      is_core: false
    });
  };
  
  // Navigate to formulas page with create new formula
  const handleCreateClick = () => {
    navigate('/?createFact=true');
  };
  
  // Handle edit click
  const handleEditClick = (fact: Fact) => {
    setSelectedFact(fact);
    setFormState({
      fact_id: fact.fact_id,
      internal_name: fact.internal_name,
      user_friendly_name: fact.user_friendly_name,
      calculation: fact.calculation,
      is_core: fact.is_core
    });
    setIsEditDialogOpen(true);
  };
  
  // Handle delete click
  const handleDeleteClick = (fact: Fact) => {
    setSelectedFact(fact);
    setIsDeleteDialogOpen(true);
  };
  
  // Handle set active click
  const handleSetActiveClick = async (fact: Fact) => {
    try {
      await setActiveFact(fact.fact_id);
      toast({
        title: 'Success',
        description: `Fact "${fact.user_friendly_name}" is now active.`,
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: `Failed to set fact as active: ${(error as Error).message}`,
        variant: 'destructive'
      });
    }
  };
  
  // Handle toggle active click
  const handleToggleActiveClick = async (fact: Fact) => {
    try {
      const updatedFact = await toggleFactActive(fact.fact_id);
      const newStatus = updatedFact.is_active ? 'active' : 'inactive';
      toast({
        title: 'Success',
        description: `Fact "${fact.user_friendly_name}" is now ${newStatus}.`,
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: `Failed to toggle fact status: ${(error as Error).message}`,
        variant: 'destructive'
      });
    }
  };
  
  // Handle create form submit
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createFact({
        fact_id: formState.fact_id,
        internal_name: formState.internal_name,
        user_friendly_name: formState.user_friendly_name,
        calculation: formState.calculation,
        is_core: formState.is_core
      });
      setIsCreateDialogOpen(false);
      resetForm();
      toast({
        title: 'Success',
        description: 'Fact created successfully!'
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: `Failed to create fact: ${(error as Error).message}`,
        variant: 'destructive'
      });
    }
  };
  
  // Handle edit form submit
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFact) return;
    
    try {
      await updateFact(selectedFact.fact_id, {
        user_friendly_name: formState.user_friendly_name,
        calculation: formState.calculation,
        updated_by: 'system'
      });
      setIsEditDialogOpen(false);
      resetForm();
      toast({
        title: 'Success',
        description: 'Fact updated successfully!'
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: `Failed to update fact: ${(error as Error).message}`,
        variant: 'destructive'
      });
    }
  };
  
  // Handle delete confirm
  const handleDeleteConfirm = async () => {
    if (!selectedFact) return;
    
    try {
      await deleteFact(selectedFact.fact_id);
      setIsDeleteDialogOpen(false);
      toast({
        title: 'Success',
        description: 'Fact deleted successfully!'
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: `Failed to delete fact: ${(error as Error).message}`,
        variant: 'destructive'
      });
    }
  };
  
  // Filter facts based on search text
  const filteredFacts = Array.isArray(facts) ? 
    facts.filter(fact => 
      fact.internal_name.toLowerCase().includes(filterText.toLowerCase()) ||
      fact.user_friendly_name.toLowerCase().includes(filterText.toLowerCase())
    ) : 
    [];
  
  return (
    <div className="container mx-auto py-4">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold">Facts</h2>
        <Button onClick={handleCreateClick}>Create New Fact</Button>
      </div>
      
      <div className="mb-4">
        <Input
          placeholder="Filter facts..."
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          className="max-w-md"
        />
      </div>
      
      {isLoading ? (
        <div className="text-center p-4">Loading facts...</div>
      ) : error ? (
        <div className="text-center text-red-500 p-4">Error loading facts: {String(error)}</div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Internal Name</TableHead>
                <TableHead>Display Name</TableHead>
                <TableHead>Calculation</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredFacts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center">
                    No facts found.
                  </TableCell>
                </TableRow>
              ) : (
                filteredFacts.map(fact => (
                  <TableRow key={fact.fact_id}>
                    <TableCell className="font-mono text-xs">{fact.fact_id}</TableCell>
                    <TableCell>{fact.internal_name}</TableCell>
                    <TableCell>{fact.user_friendly_name}</TableCell>
                    <TableCell className="font-mono text-xs max-w-[200px] truncate">
                      {fact.calculation}
                    </TableCell>
                    <TableCell>
                      {fact.is_active ? (
                        <Badge variant="secondary" className="bg-green-100 text-green-800">
                          Active
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="bg-gray-100 text-gray-800">
                          Inactive
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {fact.is_core ? (
                        <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                          <StarIcon className="h-3 w-3 mr-1" />
                          Core
                        </Badge>
                      ) : (
                        <Badge variant="outline">Custom</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button 
                          variant="outline" 
                          size="icon"
                          title="Edit"
                          onClick={() => handleEditClick(fact)}
                        >
                          <PencilIcon className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="outline" 
                          size="icon"
                          title="View History"
                          onClick={() => onViewVersions(fact.fact_id)}
                        >
                          <HistoryIcon className="h-4 w-4" />
                        </Button>
                        {/* Show Set Active button for inactive facts */}
                        {!fact.is_active && (
                          <Button 
                            variant="outline" 
                            size="icon"
                            className="text-green-600"
                            title="Set Active"
                            onClick={() => handleSetActiveClick(fact)}
                            disabled={isSettingActive}
                          >
                            <CheckIcon className="h-4 w-4" />
                          </Button>
                        )}
                        
                        {/* Show Toggle Active button for all facts */}
                        <Button 
                          variant="outline" 
                          size="icon"
                          className={fact.is_active ? "text-amber-600" : "text-gray-400"}
                          title={fact.is_active ? "Deactivate" : "Activate"}
                          onClick={() => handleToggleActiveClick(fact)}
                          disabled={isTogglingActive}
                        >
                          <PowerIcon className="h-4 w-4" />
                        </Button>
                        
                        {/* Show Delete button for non-core and non-active facts */}
                        {!fact.is_core && !fact.is_active && (
                          <Button 
                            variant="outline"
                            size="icon"
                            className="text-red-600"
                            title="Delete"
                            onClick={() => handleDeleteClick(fact)}
                          >
                            <TrashIcon className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}
      
      {/* Create Fact Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Fact</DialogTitle>
            <DialogDescription>
              Create a new fact that can be used in formula calculations.
            </DialogDescription>
          </DialogHeader>
          
          <form onSubmit={handleCreateSubmit}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="fact_id" className="text-right">
                  ID
                </Label>
                <Input
                  id="fact_id"
                  value={formState.fact_id}
                  onChange={(e) => setFormState({...formState, fact_id: e.target.value})}
                  className="col-span-3"
                  required
                />
              </div>
              
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="internal_name" className="text-right">
                  Internal Name
                </Label>
                <Input
                  id="internal_name"
                  value={formState.internal_name}
                  onChange={(e) => setFormState({...formState, internal_name: e.target.value})}
                  className="col-span-3"
                  required
                />
              </div>
              
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="user_friendly_name" className="text-right">
                  Display Name
                </Label>
                <Input
                  id="user_friendly_name"
                  value={formState.user_friendly_name}
                  onChange={(e) => setFormState({...formState, user_friendly_name: e.target.value})}
                  className="col-span-3"
                  required
                />
              </div>
              
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="calculation" className="text-right">
                  Calculation
                </Label>
                <Textarea
                  id="calculation"
                  value={formState.calculation}
                  onChange={(e) => setFormState({...formState, calculation: e.target.value})}
                  className="col-span-3"
                  rows={4}
                  required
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
                    checked={formState.is_core}
                    onCheckedChange={(checked) => 
                      setFormState({...formState, is_core: checked === true})
                    }
                  />
                </div>
              </div>
            </div>
            
            <DialogFooter>
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setIsCreateDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isCreating}>
                {isCreating ? "Creating..." : "Create Fact"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      
      {/* Edit Fact Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Fact</DialogTitle>
            <DialogDescription>
              Update the fact details.
            </DialogDescription>
          </DialogHeader>
          
          <form onSubmit={handleEditSubmit}>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="edit-fact-id" className="text-right">
                  ID
                </Label>
                <Input
                  id="edit-fact-id"
                  value={formState.fact_id}
                  className="col-span-3"
                  disabled
                />
              </div>
              
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="edit-internal-name" className="text-right">
                  Internal Name
                </Label>
                <Input
                  id="edit-internal-name"
                  value={formState.internal_name}
                  className="col-span-3"
                  disabled
                />
              </div>
              
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="edit-display-name" className="text-right">
                  Display Name
                </Label>
                <Input
                  id="edit-display-name"
                  value={formState.user_friendly_name}
                  onChange={(e) => setFormState({...formState, user_friendly_name: e.target.value})}
                  className="col-span-3"
                  required
                />
              </div>
              
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="edit-calculation" className="text-right">
                  Calculation
                </Label>
                <Textarea
                  id="edit-calculation"
                  value={formState.calculation}
                  onChange={(e) => setFormState({...formState, calculation: e.target.value})}
                  className="col-span-3"
                  rows={4}
                  required
                />
              </div>
            </div>
            
            <DialogFooter>
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setIsEditDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isUpdating}>
                {isUpdating ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      
      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm Delete</DialogTitle>
          </DialogHeader>
          
          <div className="py-4">
            <p>
              Are you sure you want to delete the fact "{selectedFact?.user_friendly_name}"?
              This action cannot be undone.
            </p>
          </div>
          
          <DialogFooter>
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => setIsDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button 
              type="button" 
              variant="destructive" 
              onClick={handleDeleteConfirm}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}