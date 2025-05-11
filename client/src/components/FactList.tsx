import React, { useState } from 'react';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter 
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useFacts } from '@/hooks/useFacts';
import { PencilIcon, HistoryIcon, TrashIcon, CheckIcon, StarIcon } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface Fact {
  id: string;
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
  const { 
    facts, 
    isLoading, 
    createFact, 
    updateFact, 
    deleteFact, 
    setActiveFact 
  } = useFacts();
  
  const [selectedFact, setSelectedFact] = useState<Fact | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  // Form states
  const [formId, setFormId] = useState('');
  const [formInternalName, setFormInternalName] = useState('');
  const [formUserFriendlyName, setFormUserFriendlyName] = useState('');
  const [formCalculation, setFormCalculation] = useState('');
  
  // Filter facts based on search text
  const filteredFacts = facts?.filter(fact => 
    fact.internal_name.toLowerCase().includes(filterText.toLowerCase()) || 
    fact.user_friendly_name.toLowerCase().includes(filterText.toLowerCase())
  ) || [];

  const handleEditClick = (fact: Fact) => {
    setSelectedFact(fact);
    setFormUserFriendlyName(fact.user_friendly_name);
    setFormCalculation(fact.calculation);
    setIsEditDialogOpen(true);
  };
  
  const handleCreateClick = () => {
    setFormId('');
    setFormInternalName('');
    setFormUserFriendlyName('');
    setFormCalculation('');
    setIsCreateDialogOpen(true);
  };
  
  const handleDeleteClick = (fact: Fact) => {
    setSelectedFact(fact);
    setIsDeleteDialogOpen(true);
  };
  
  const handleSetActiveClick = async (fact: Fact) => {
    try {
      await setActiveFact(fact.id);
      toast({
        title: "Fact activated",
        description: `${fact.user_friendly_name} is now the active fact for ${fact.internal_name}`
      });
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to set active fact: ${(error as Error).message}`,
        variant: "destructive"
      });
    }
  };
  
  const handleEditSubmit = async () => {
    if (!selectedFact) return;
    
    try {
      await updateFact(selectedFact.id, {
        user_friendly_name: formUserFriendlyName,
        calculation: formCalculation
      });
      
      setIsEditDialogOpen(false);
      toast({
        title: "Fact updated",
        description: `${formUserFriendlyName} has been updated successfully`
      });
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to update fact: ${(error as Error).message}`,
        variant: "destructive"
      });
    }
  };
  
  const handleCreateSubmit = async () => {
    // Generate ID based on the internal name if not provided
    const id = formId || `${Date.now().toString().substring(7)}_${formInternalName}`;
    
    try {
      await createFact({
        id,
        internal_name: formInternalName,
        user_friendly_name: formUserFriendlyName,
        calculation: formCalculation,
        is_core: false
      });
      
      setIsCreateDialogOpen(false);
      toast({
        title: "Fact created",
        description: `${formUserFriendlyName} has been created successfully`
      });
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to create fact: ${(error as Error).message}`,
        variant: "destructive"
      });
    }
  };
  
  const handleDeleteSubmit = async () => {
    if (!selectedFact) return;
    
    try {
      await deleteFact(selectedFact.id);
      setIsDeleteDialogOpen(false);
      toast({
        title: "Fact deleted",
        description: `${selectedFact.user_friendly_name} has been deleted`
      });
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to delete fact: ${(error as Error).message}`,
        variant: "destructive"
      });
    }
  };
  
  if (isLoading) {
    return <div className="text-center p-4">Loading facts...</div>;
  }
  
  return (
    <div className="container mx-auto py-4">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold">Facts Management</h2>
        <Button onClick={handleCreateClick}>+ New Fact</Button>
      </div>
      
      <div className="mb-4">
        <Input
          placeholder="Filter by name..."
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          className="max-w-sm"
        />
      </div>
      
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>Internal Name</TableHead>
              <TableHead>User-Friendly Name</TableHead>
              <TableHead>Calculation</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredFacts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center">
                  No facts found. Create a new fact to get started.
                </TableCell>
              </TableRow>
            ) : (
              filteredFacts.map((fact) => (
                <TableRow key={fact.id}>
                  <TableCell className="font-mono text-xs">{fact.id}</TableCell>
                  <TableCell>{fact.internal_name}</TableCell>
                  <TableCell>{fact.user_friendly_name}</TableCell>
                  <TableCell className="font-mono text-xs">{fact.calculation}</TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      {fact.is_core && (
                        <Badge variant="secondary">Core</Badge>
                      )}
                      {fact.is_active && (
                        <Badge variant="default">Active</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button 
                        variant="outline" 
                        size="icon" 
                        onClick={() => handleEditClick(fact)}
                        disabled={fact.is_core}
                      >
                        <PencilIcon className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="outline" 
                        size="icon" 
                        onClick={() => handleDeleteClick(fact)}
                        disabled={fact.is_core}
                      >
                        <TrashIcon className="h-4 w-4" />
                      </Button>
                      {!fact.is_active && (
                        <Button 
                          variant="outline" 
                          size="icon" 
                          onClick={() => handleSetActiveClick(fact)}
                        >
                          <StarIcon className="h-4 w-4" />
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
      
      {/* Edit Fact Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Fact</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="edit-user-friendly-name">User-Friendly Name</Label>
              <Input 
                id="edit-user-friendly-name" 
                value={formUserFriendlyName}
                onChange={(e) => setFormUserFriendlyName(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-calculation">Calculation</Label>
              <Input 
                id="edit-calculation" 
                value={formCalculation}
                onChange={(e) => setFormCalculation(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleEditSubmit}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Create Fact Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Fact</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="create-id">ID (optional)</Label>
              <Input 
                id="create-id" 
                placeholder="e.g., 11_edited_revenue" 
                value={formId}
                onChange={(e) => setFormId(e.target.value)}
              />
              <p className="text-xs text-gray-500">
                Leave blank to auto-generate based on internal name
              </p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-internal-name">Internal Name</Label>
              <Input 
                id="create-internal-name" 
                placeholder="e.g., revenue" 
                value={formInternalName}
                onChange={(e) => setFormInternalName(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-user-friendly-name">User-Friendly Name</Label>
              <Input 
                id="create-user-friendly-name" 
                placeholder="e.g., Adjusted Revenue" 
                value={formUserFriendlyName}
                onChange={(e) => setFormUserFriendlyName(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-calculation">Calculation</Label>
              <Input 
                id="create-calculation" 
                placeholder="e.g., SUM(revenue) - tax" 
                value={formCalculation}
                onChange={(e) => setFormCalculation(e.target.value)}
                required
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleCreateSubmit} disabled={!formInternalName || !formUserFriendlyName || !formCalculation}>Create Fact</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Deletion</DialogTitle>
          </DialogHeader>
          <p>
            Are you sure you want to delete the fact "{selectedFact?.user_friendly_name}"? 
            This action cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteSubmit}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}