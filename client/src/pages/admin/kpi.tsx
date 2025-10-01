import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sidebar } from "@/components/ui/sidebar";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { TrendingUp, Users, MessageSquare, Star, DollarSign } from "lucide-react";

interface EmployeeKpi {
  id: string;
  employeeUserId: string;
  employeeName: string;
  invites_count: number;
  moderation_actions: number;
  content_posts: number;
  nps: number;
  bonus_eur: number;
  calculated_bonus: string;
  calculated_invites: number;
  calculated_moderation: number;
  isReadOnly: boolean;
}

export default function AdminKpi() {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  
  const today = new Date();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
  const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  
  const [fromDate, setFromDate] = useState(firstDay.toISOString().split('T')[0]);
  const [toDate, setToDate] = useState(lastDay.toISOString().split('T')[0]);
  const [npsInputs, setNpsInputs] = useState<Record<string, number>>({});

  const { data: kpis, isLoading } = useQuery<EmployeeKpi[]>({
    queryKey: ["/api/kpi", { from: fromDate, to: toDate }],
    enabled: !!user,
  });

  const updateKpiMutation = useMutation({
    mutationFn: async ({ employeeUserId, nps }: { employeeUserId: string; nps: number }) => {
      const kpi = kpis?.find(k => k.employeeUserId === employeeUserId);
      return apiRequest("POST", "/api/kpi/upsert", {
        employeeUserId,
        periodStart: fromDate,
        periodEnd: toDate,
        nps,
        invitesCount: kpi?.calculated_invites || 0,
        moderationActions: kpi?.calculated_moderation || 0,
        contentPosts: 0
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kpi"] });
      toast({
        title: "KPI Updated",
        description: "Employee KPI data has been saved.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error.message || "Unable to update KPI.",
        variant: "destructive"
      });
    }
  });

  const handleNpsUpdate = (employeeUserId: string) => {
    const nps = npsInputs[employeeUserId] || 0;
    updateKpiMutation.mutate({ employeeUserId, nps });
  };

  if (!user || !profile) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p>Please log in to access admin panel.</p>
      </div>
    );
  }

  const isAdmin = profile.role === 'admin';
  
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p>Access denied. Admin privileges required.</p>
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

  const employees = kpis || [];
  const totalBonus = employees.reduce((sum, emp) => sum + parseFloat(emp.calculated_bonus || '0'), 0);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="flex pt-16">
        <Sidebar />
        
        <main className="flex-1 md:ml-64 p-6 space-y-8">
          <section className="space-y-4" data-testid="section-kpi-header">
            <div>
              <h1 className="text-3xl font-bold">Employee KPIs</h1>
              <p className="text-muted-foreground">
                Track and manage employee performance metrics
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="from-date">Period Start</Label>
                <Input
                  id="from-date"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  data-testid="input-from-date"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="to-date">Period End</Label>
                <Input
                  id="to-date"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  data-testid="input-to-date"
                />
              </div>
            </div>

            <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
              <CardContent className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-primary">{employees.length}</div>
                    <div className="text-sm text-muted-foreground">Employees</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-accent">
                      {employees.reduce((sum, emp) => sum + emp.invites_count, 0)}
                    </div>
                    <div className="text-sm text-muted-foreground">Total Invites</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-foreground">
                      {employees.reduce((sum, emp) => sum + emp.moderation_actions, 0)}
                    </div>
                    <div className="text-sm text-muted-foreground">Mod Actions</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-600">
                      €{totalBonus.toFixed(2)}
                    </div>
                    <div className="text-sm text-muted-foreground">Total Bonus</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </section>

          <section className="space-y-6" data-testid="section-employee-kpis">
            <h2 className="text-2xl font-bold">Employee Performance</h2>
            
            {employees.length === 0 ? (
              <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
                <CardContent className="p-12 text-center">
                  <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-semibold mb-2">No Employee Data</h3>
                  <p className="text-muted-foreground">
                    No employees found with role 'admin' or no data for selected period.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {employees.map((employee) => (
                  <Card 
                    key={employee.employeeUserId} 
                    className="glass-card bg-card/50 backdrop-blur-sm border border-border/50"
                    data-testid={`card-employee-${employee.employeeUserId}`}
                  >
                    <CardHeader>
                      <CardTitle className="text-xl" data-testid={`text-employee-name-${employee.employeeUserId}`}>
                        {employee.employeeName || 'Unknown Employee'}
                      </CardTitle>
                    </CardHeader>
                    
                    <CardContent className="space-y-6">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center text-sm text-muted-foreground">
                            <TrendingUp className="h-4 w-4 mr-2" />
                            Invites
                          </div>
                          <div className="text-2xl font-bold" data-testid={`text-invites-${employee.employeeUserId}`}>
                            {employee.invites_count}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            +€{(employee.invites_count * 0.2).toFixed(2)}
                          </div>
                        </div>
                        
                        <div className="space-y-1">
                          <div className="flex items-center text-sm text-muted-foreground">
                            <MessageSquare className="h-4 w-4 mr-2" />
                            Mod Actions
                          </div>
                          <div className="text-2xl font-bold" data-testid={`text-moderation-${employee.employeeUserId}`}>
                            {employee.moderation_actions}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            +€{(employee.moderation_actions * 0.1).toFixed(2)}
                          </div>
                        </div>
                        
                        <div className="space-y-1">
                          <div className="flex items-center text-sm text-muted-foreground">
                            <Star className="h-4 w-4 mr-2" />
                            Posts
                          </div>
                          <div className="text-2xl font-bold">
                            {employee.content_posts}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            (stub)
                          </div>
                        </div>
                        
                        <div className="space-y-1">
                          <div className="flex items-center text-sm text-muted-foreground">
                            <DollarSign className="h-4 w-4 mr-2" />
                            Bonus
                          </div>
                          <div className="text-2xl font-bold text-green-600" data-testid={`text-bonus-${employee.employeeUserId}`}>
                            €{employee.calculated_bonus}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            base: €100
                          </div>
                        </div>
                      </div>
                      
                      <div className="pt-4 border-t border-border">
                        <div className="flex items-end gap-4">
                          <div className="flex-1 space-y-2">
                            <Label htmlFor={`nps-${employee.employeeUserId}`}>
                              NPS Score (€0.50 per point)
                            </Label>
                            <Input
                              id={`nps-${employee.employeeUserId}`}
                              type="number"
                              step="0.1"
                              placeholder="Enter NPS score"
                              value={npsInputs[employee.employeeUserId] ?? employee.nps ?? ''}
                              onChange={(e) => setNpsInputs(prev => ({
                                ...prev,
                                [employee.employeeUserId]: parseFloat(e.target.value) || 0
                              }))}
                              disabled={employee.isReadOnly}
                              data-testid={`input-nps-${employee.employeeUserId}`}
                            />
                          </div>
                          <Button
                            onClick={() => handleNpsUpdate(employee.employeeUserId)}
                            disabled={updateKpiMutation.isPending || employee.isReadOnly}
                            data-testid={`button-save-nps-${employee.employeeUserId}`}
                          >
                            Save NPS
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
