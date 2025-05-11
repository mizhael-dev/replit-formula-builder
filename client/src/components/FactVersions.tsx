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
import { useFacts } from '@/hooks/useFacts';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter 
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow } from 'date-fns';

interface FactVersionsProps {
  factId: string;
  onClose: () => void;
}

interface FactVersion {
  version_id: number;
  fact_id: string;
  calculation: string;
  user_friendly_name: string;
  updated_at: string;
  updated_by: string;
}

export default function FactVersions({ factId, onClose }: FactVersionsProps) {
  const { toast } = useToast();
  const { getFactVersions, revertFact, isReverting } = useFacts();
  const { data: versions, isLoading } = getFactVersions(factId);
  
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [selectedVersion, setSelectedVersion] = useState<FactVersion | null>(null);
  
  const handleRevertClick = (version: FactVersion) => {
    setSelectedVersion(version);
    setIsConfirmOpen(true);
  };
  
  const handleConfirmRevert = async () => {
    if (!selectedVersion) return;
    
    try {
      await revertFact(factId, selectedVersion.version_id);
      setIsConfirmOpen(false);
      toast({
        title: "Version restored",
        description: "The fact has been reverted to the selected version."
      });
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to revert fact: ${(error as Error).message}`,
        variant: "destructive"
      });
    }
  };
  
  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return formatDistanceToNow(date, { addSuffix: true });
    } catch (e) {
      return dateString;
    }
  };
  
  if (isLoading) {
    return <div className="text-center p-4">Loading versions...</div>;
  }
  
  return (
    <div className="container mx-auto py-4">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold">Version History</h2>
        <Button variant="outline" onClick={onClose}>Close</Button>
      </div>
      
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Version ID</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Calculation</TableHead>
              <TableHead>Updated By</TableHead>
              <TableHead>Updated</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {versions?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center">
                  No version history available for this fact.
                </TableCell>
              </TableRow>
            ) : (
              versions?.map((version: FactVersion) => (
                <TableRow key={version.version_id}>
                  <TableCell>{version.version_id}</TableCell>
                  <TableCell>{version.user_friendly_name}</TableCell>
                  <TableCell className="font-mono text-xs">{version.calculation}</TableCell>
                  <TableCell>{version.updated_by}</TableCell>
                  <TableCell>{formatDate(version.updated_at)}</TableCell>
                  <TableCell>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => handleRevertClick(version)}
                    >
                      Restore
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      
      {/* Confirmation Dialog */}
      <Dialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Revert</DialogTitle>
          </DialogHeader>
          <p>
            Are you sure you want to revert the fact to version {selectedVersion?.version_id}?
            This will create a new version with the current state before reverting.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsConfirmOpen(false)}>Cancel</Button>
            <Button 
              onClick={handleConfirmRevert} 
              disabled={isReverting}
            >
              {isReverting ? "Reverting..." : "Revert"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}