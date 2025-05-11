import { useState } from "react";
import { 
  Card, 
  CardContent, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Clipboard } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

interface GeneratedCodePanelProps {
  sqlQuery: string;
  scalaCode: string;
  isLoading: boolean;
}

export default function GeneratedCodePanel({
  sqlQuery,
  scalaCode,
  isLoading
}: GeneratedCodePanelProps) {
  const { toast } = useToast();
  const [copiedSQL, setCopiedSQL] = useState(false);
  const [copiedScala, setCopiedScala] = useState(false);

  // Copy SQL to clipboard
  const handleCopySQL = () => {
    navigator.clipboard.writeText(sqlQuery).then(() => {
      setCopiedSQL(true);
      toast({
        title: "Copied!",
        description: "SQL query copied to clipboard",
      });
      setTimeout(() => setCopiedSQL(false), 2000);
    });
  };

  // Copy Scala code to clipboard
  const handleCopyScala = () => {
    navigator.clipboard.writeText(scalaCode).then(() => {
      setCopiedScala(true);
      toast({
        title: "Copied!",
        description: "Scala code copied to clipboard",
      });
      setTimeout(() => setCopiedScala(false), 2000);
    });
  };

  return (
    <>
      {/* SQL Query Card */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between py-4">
          <CardTitle>Generated SQL</CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopySQL}
            disabled={!sqlQuery || isLoading}
            className="text-primary hover:text-primary-dark"
          >
            <Clipboard className="h-4 w-4 mr-1" /> 
            {copiedSQL ? "Copied!" : "Copy"}
          </Button>
        </CardHeader>
        <CardContent className="bg-neutral-900 rounded-b-lg p-0">
          {isLoading ? (
            <div className="p-4">
              <Skeleton className="h-20 w-full bg-neutral-800" />
            </div>
          ) : (
            <pre className="code-block text-white text-sm overflow-x-auto p-4 m-0 rounded-b-lg">
              {sqlQuery || "-- Test your formula to generate SQL"}
            </pre>
          )}
        </CardContent>
      </Card>

      {/* Scala Code Card */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between py-4">
          <CardTitle>Generated Scala Code</CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopyScala}
            disabled={!scalaCode || isLoading}
            className="text-primary hover:text-primary-dark"
          >
            <Clipboard className="h-4 w-4 mr-1" /> 
            {copiedScala ? "Copied!" : "Copy"}
          </Button>
        </CardHeader>
        <CardContent className="bg-neutral-900 rounded-b-lg p-0">
          {isLoading ? (
            <div className="p-4">
              <Skeleton className="h-32 w-full bg-neutral-800" />
            </div>
          ) : (
            <pre className="code-block text-white text-sm overflow-x-auto p-4 m-0 rounded-b-lg">
              {scalaCode || "// Test your formula to generate Scala code"}
            </pre>
          )}
        </CardContent>
      </Card>
    </>
  );
}
