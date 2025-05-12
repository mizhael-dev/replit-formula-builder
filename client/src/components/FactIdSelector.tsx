import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { useFacts } from '@/hooks/useFacts';

interface Fact {
  fact_id: string;
  internal_name: string;
  user_friendly_name: string;
  is_active: boolean;
  is_core?: boolean;
}

interface FactIdSelectorProps {
  open: boolean;
  onClose: () => void;
  factName: string;
  onSelect: (factId: string) => void;
}

export default function FactIdSelector({ open, onClose, factName, onSelect }: FactIdSelectorProps) {
  const [selectedFactId, setSelectedFactId] = useState<string>('');
  const { facts } = useFacts();
  
  // Filter facts that match the internal_name, including core facts
  const matchingFacts = Array.isArray(facts) 
    ? facts.filter((fact: Fact) => fact.internal_name === factName)
    : [];
    
  // Add debug logging to see what facts we have
  console.log(`Found ${matchingFacts.length} matching facts for ${factName}:`, 
    matchingFacts.map(f => `${f.fact_id} (${f.internal_name}) - ${f.is_core ? 'core' : 'user'}`));
  
  useEffect(() => {
    // Reset selection when dialog opens
    if (open) {
      setSelectedFactId('');
    }
  }, [open]);
  
  const handleConfirm = () => {
    if (selectedFactId) {
      onSelect(selectedFactId);
      onClose();
    }
  };
  
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Select a specific fact</DialogTitle>
          <DialogDescription>
            The calculation references '{factName}', which is the same as the internal name.
            Please select a specific fact ID for '{factName}' to use in the calculation to avoid circular references.
          </DialogDescription>
        </DialogHeader>
        
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label htmlFor="factId" className="text-right">
              Fact ID
            </Label>
            <Select
              value={selectedFactId}
              onValueChange={setSelectedFactId}
            >
              <SelectTrigger className="col-span-3">
                <SelectValue placeholder="Select a fact ID" />
              </SelectTrigger>
              <SelectContent>
                {matchingFacts.map((fact: Fact) => (
                  <SelectItem key={fact.fact_id} value={fact.fact_id}>
                    {fact.fact_id} - {fact.user_friendly_name} {fact.is_active ? '(Active)' : ''} {fact.is_core ? '(Core)' : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleConfirm} disabled={!selectedFactId}>
            Confirm
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}