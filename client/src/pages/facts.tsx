import React, { useState } from 'react';
import FactList from '@/components/FactList';
import FactVersions from '@/components/FactVersions';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';

export default function FactsPage() {
  const [selectedFactId, setSelectedFactId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("list");
  
  const handleViewVersions = (factId: string) => {
    setSelectedFactId(factId);
    setActiveTab("versions");
  };
  
  const handleCloseVersions = () => {
    setActiveTab("list");
  };
  
  return (
    <QueryClientProvider client={queryClient}>
      <div className="container mx-auto py-6">
        <h1 className="text-3xl font-bold mb-6">Fact Management</h1>
        
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="mb-4">
            <TabsTrigger value="list">Facts List</TabsTrigger>
            {selectedFactId && (
              <TabsTrigger value="versions">Version History</TabsTrigger>
            )}
          </TabsList>
          <TabsContent value="list" className="border rounded-md p-4">
            <FactList onViewVersions={handleViewVersions} />
          </TabsContent>
          {selectedFactId && (
            <TabsContent value="versions" className="border rounded-md p-4">
              <FactVersions factId={selectedFactId} onClose={handleCloseVersions} />
            </TabsContent>
          )}
        </Tabs>
      </div>
    </QueryClientProvider>
  );
}