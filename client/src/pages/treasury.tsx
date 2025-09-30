import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Sidebar } from "@/components/ui/sidebar";
import { useAuth } from "@/lib/auth";
import { 
  Vault, 
  TrendingUp, 
  TrendingDown, 
  PieChart, 
  DollarSign,
  Calendar,
  Users,
  ArrowUpRight,
  ArrowDownRight
} from "lucide-react";

interface TreasuryData {
  transactions: Array<{
    id: string;
    type: "income" | "expense";
    category: string;
    amount: string;
    description: string;
    createdAt: string;
  }>;
  balance: number;
  monthlyContributions: number;
}

export default function Treasury() {
  const { user, profile } = useAuth();

  const { data: treasuryData, isLoading } = useQuery<TreasuryData>({
    queryKey: ["/api/treasury"],
    enabled: !!user,
  });

  if (!user || !profile) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p>Please log in to access treasury information.</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  const balance = treasuryData?.balance || 0;
  const monthlyContributions = treasuryData?.monthlyContributions || 0;
  const transactions = treasuryData?.transactions || [];

  // Calculate budget allocation (example percentages)
  const budgetAllocations = [
    { category: "Platform Development", percentage: 30, amount: balance * 0.3, color: "bg-primary" },
    { category: "Content Creation", percentage: 20, amount: balance * 0.2, color: "bg-accent" },
    { category: "Communication", percentage: 10, amount: balance * 0.1, color: "bg-secondary" },
    { category: "Employee Compensation", percentage: 10, amount: balance * 0.1, color: "bg-muted" },
    { category: "Reserve Fund", percentage: 30, amount: balance * 0.3, color: "bg-primary/60" },
  ];

  const monthlyTarget = 3000;
  const contributionProgress = (monthlyContributions / monthlyTarget) * 100;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="flex pt-16">
        <Sidebar />
        
        <main className="flex-1 md:ml-64 p-6 space-y-8">
          {/* Header */}
          <section className="space-y-4" data-testid="section-treasury-header">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold">Treasury Dashboard</h1>
                <p className="text-muted-foreground">
                  Transparent financial management and budget allocation
                </p>
              </div>
              
              <Button variant="outline" data-testid="button-full-report">
                <ArrowUpRight className="h-4 w-4 mr-2" />
                Full Report
              </Button>
            </div>

            {/* Key Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6" data-testid="section-treasury-metrics">
              {/* Total Balance */}
              <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">Total Balance</p>
                      <p className="text-3xl font-bold text-primary" data-testid="text-total-balance">
                        €{balance.toLocaleString()}
                      </p>
                      <p className="text-xs text-muted-foreground">Available funds</p>
                    </div>
                    <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center">
                      <Vault className="text-primary h-6 w-6" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Monthly Contributions */}
              <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">Monthly Contributions</p>
                      <p className="text-3xl font-bold text-accent" data-testid="text-monthly-contributions">
                        €{monthlyContributions.toLocaleString()}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Target: €{monthlyTarget.toLocaleString()} ({contributionProgress.toFixed(1)}%)
                      </p>
                    </div>
                    <div className="w-12 h-12 bg-accent/20 rounded-xl flex items-center justify-center">
                      <TrendingUp className="text-accent h-6 w-6" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Active Contributors */}
              <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">Active Contributors</p>
                      <p className="text-3xl font-bold text-foreground" data-testid="text-active-contributors">
                        64
                      </p>
                      <p className="text-xs text-muted-foreground">This month</p>
                    </div>
                    <div className="w-12 h-12 bg-secondary rounded-xl flex items-center justify-center">
                      <Users className="text-foreground h-6 w-6" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </section>

          {/* Monthly Progress */}
          <section className="space-y-6" data-testid="section-monthly-progress">
            <h2 className="text-2xl font-bold">Monthly Progress</h2>
            
            <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
              <CardContent className="p-6">
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-semibold">Contribution Target</h3>
                    <span className={`text-lg font-bold ${contributionProgress >= 100 ? "text-primary" : "text-accent"}`}>
                      {contributionProgress.toFixed(1)}%
                    </span>
                  </div>
                  
                  <Progress value={Math.min(contributionProgress, 100)} className="h-3" />
                  
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>€{monthlyContributions.toLocaleString()} raised</span>
                    <span>€{(monthlyTarget - monthlyContributions).toLocaleString()} remaining</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </section>

          {/* Budget Allocation */}
          <section className="space-y-6" data-testid="section-budget-allocation">
            <h2 className="text-2xl font-bold">Budget Allocation</h2>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Allocation Chart */}
              <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <PieChart className="h-5 w-5" />
                    <span>Current Distribution</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {budgetAllocations.map((allocation, index) => (
                    <div key={index} className="space-y-2" data-testid={`allocation-${index}`}>
                      <div className="flex justify-between text-sm">
                        <span>{allocation.category}</span>
                        <span className="font-medium">
                          {allocation.percentage}% (€{allocation.amount.toLocaleString()})
                        </span>
                      </div>
                      <div className="w-full bg-secondary rounded-full h-2">
                        <div 
                          className={`h-2 rounded-full ${allocation.color}`}
                          style={{ width: `${allocation.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Allocation Details */}
              <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
                <CardHeader>
                  <CardTitle>Allocation Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {budgetAllocations.map((allocation, index) => (
                    <div key={index} className="flex justify-between items-center p-3 bg-secondary/20 rounded-lg">
                      <div>
                        <div className="font-medium">{allocation.category}</div>
                        <div className="text-xs text-muted-foreground">
                          {allocation.percentage}% of total budget
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold">€{allocation.amount.toLocaleString()}</div>
                        <div className="text-xs text-muted-foreground">allocated</div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </section>

          {/* Recent Transactions */}
          <section className="space-y-6" data-testid="section-recent-transactions">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold">Transaction History</h2>
              <span className="text-sm text-muted-foreground">
                Showing last {transactions.length} transactions
              </span>
            </div>
            
            <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
              <CardContent className="p-6">
                {transactions.length === 0 ? (
                  <div className="text-center py-8">
                    <DollarSign className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="font-semibold mb-2">No Transactions Yet</h3>
                    <p className="text-muted-foreground">
                      Financial transactions will appear here once they are recorded.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2">
                    {transactions.map((transaction) => (
                      <div 
                        key={transaction.id} 
                        className="flex items-center justify-between p-4 bg-secondary/20 rounded-lg"
                        data-testid={`transaction-${transaction.id}`}
                      >
                        <div className="flex items-center space-x-3">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                            transaction.type === "income" ? "bg-primary/20" : "bg-destructive/20"
                          }`}>
                            {transaction.type === "income" ? (
                              <ArrowUpRight className={`h-5 w-5 ${
                                transaction.type === "income" ? "text-primary" : "text-destructive"
                              }`} />
                            ) : (
                              <ArrowDownRight className="h-5 w-5 text-destructive" />
                            )}
                          </div>
                          <div>
                            <div className="font-medium">{transaction.description}</div>
                            <div className="text-sm text-muted-foreground">
                              {transaction.category} • {new Date(transaction.createdAt).toLocaleDateString()}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className={`font-bold ${
                            transaction.type === "income" ? "text-primary" : "text-destructive"
                          }`}>
                            {transaction.type === "income" ? "+" : "-"}€{Number(transaction.amount).toLocaleString()}
                          </div>
                          <div className="text-xs text-muted-foreground capitalize">
                            {transaction.type}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </section>

          {/* Transparency Notice */}
          <section className="space-y-6" data-testid="section-transparency-notice">
            <Card className="glass-card bg-primary/10 backdrop-blur-sm border border-primary/20">
              <CardContent className="p-6">
                <div className="flex items-start space-x-3">
                  <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
                    <Vault className="h-4 w-4 text-primary-foreground" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-primary mb-2">Transparency Commitment</h3>
                    <p className="text-sm text-muted-foreground mb-3">
                      All treasury transactions are recorded and publicly auditable. Community members can 
                      vote on budget allocations and major financial decisions. This dashboard provides 
                      real-time visibility into how funds are managed and spent.
                    </p>
                    <Button variant="outline" size="sm" data-testid="button-audit-log">
                      View Audit Log
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </section>
        </main>
      </div>
    </div>
  );
}
