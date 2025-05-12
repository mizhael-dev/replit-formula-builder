import React, { useEffect, useState } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { apiRequest } from '@/lib/queryClient';
import { Skeleton } from '@/components/ui/skeleton';

interface Fact {
  fact_id: string;
  internal_name: string;
  user_friendly_name: string;
  is_active: boolean;
}

interface FactSelectorProps {
  value: string;
  onChange: (value: string) => void;
}

export default function FactSelector({ value, onChange }: FactSelectorProps) {
  const [facts, setFacts] = useState<Fact[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  useEffect(() => {
    const fetchFacts = async () => {
      try {
        setIsLoading(true);
        const res = await apiRequest('GET', '/api/facts');
        const data = await res.json();
        
        // Only include active facts
        const activeFacts = data.filter((fact: Fact) => fact.is_active);
        setFacts(activeFacts);
      } catch (err) {
        console.error('Error fetching facts:', err);
        setError('Failed to load facts. Please try again later.');
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchFacts();
  }, []);
  
  if (isLoading) {
    return <Skeleton className="h-10 w-full" />;
  }
  
  if (error) {
    return (
      <div className="text-sm text-red-500">
        {error}
      </div>
    );
  }
  
  if (facts.length === 0) {
    return (
      <div className="text-sm text-gray-500">
        No active facts available. Please create and activate facts in the Facts management section.
      </div>
    );
  }
  
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full">
        <SelectValue placeholder="Select a fact" />
      </SelectTrigger>
      <SelectContent>
        {facts.map((fact) => (
          <SelectItem key={fact.fact_id} value={fact.internal_name}>
            <div className="flex items-center gap-2">
              <span>{fact.user_friendly_name}</span>
              <Badge variant="outline" className="text-xs">
                {fact.internal_name}
              </Badge>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}