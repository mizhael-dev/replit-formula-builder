import { Switch, Route, Link } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import Facts from "@/pages/facts";
import { Button } from "@/components/ui/button";

function NavigationBar() {
  return (
    <div className="border-b py-3 px-4 flex justify-between items-center">
      <div className="text-xl font-bold">Formula Builder</div>
      <div className="flex gap-4">
        <Link href="/">
          <Button variant="ghost">Formulas</Button>
        </Link>
        <Link href="/facts">
          <Button variant="ghost">Facts</Button>
        </Link>
      </div>
    </div>
  );
}

function Router() {
  return (
    <div className="min-h-screen flex flex-col">
      <NavigationBar />
      <div className="flex-1">
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/facts" component={Facts} />
          <Route component={NotFound} />
        </Switch>
      </div>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
