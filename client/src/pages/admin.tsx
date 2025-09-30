import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sidebar } from "@/components/ui/sidebar";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { 
  CheckCircle, 
  XCircle, 
  Clock,
  Eye,
  Users
} from "lucide-react";

interface Ballot {
  id: string;
  title: string;
  description: string;
  proposedBy: string;
  options: string[];
  quorumRequired: number;
  status: string;
  secretVoteLimit: number;
  createdAt: string;
}

export default function Admin() {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const [expandedProposals, setExpandedProposals] = useState<string[]>([]);

  const { data: pendingBallots, isLoading } = useQuery({
    queryKey: ["/api/ballots", { status: "pending" }],
    enabled: !!user,
  });

  const approveMutation = useMutation({
    mutationFn: async (ballotId: string) => {
      return apiRequest("PATCH", `/api/ballots/${ballotId}/approve`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ballots"] });
      toast({
        title: "Proposal Approved",
        description: "The proposal is now active and open for voting.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Approval Failed",
        description: error.message || "Unable to approve proposal.",
        variant: "destructive"
      });
    }
  });

  const rejectMutation = useMutation({
    mutationFn: async (ballotId: string) => {
      return apiRequest("PATCH", `/api/ballots/${ballotId}/reject`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ballots"] });
      toast({
        title: "Proposal Rejected",
        description: "The proposal has been rejected.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Rejection Failed",
        description: error.message || "Unable to reject proposal.",
        variant: "destructive"
      });
    }
  });

  const toggleExpanded = (id: string) => {
    setExpandedProposals(prev => 
      prev.includes(id) ? prev.filter(pid => pid !== id) : [...prev, id]
    );
  };

  if (!user || !profile) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p>Please log in to access admin panel.</p>
      </div>
    );
  }

  // Check if user is admin
  const isAdmin = profile.isEmployee;
  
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

  const proposals = (pendingBallots as Ballot[]) || [];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="flex pt-16">
        <Sidebar />
        
        <main className="flex-1 md:ml-64 p-6 space-y-8">
          <section className="space-y-4" data-testid="section-admin-header">
            <div>
              <h1 className="text-3xl font-bold">Admin Panel</h1>
              <p className="text-muted-foreground">
                Review and manage community proposals
              </p>
            </div>

            <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
              <CardContent className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-primary">{proposals.length}</div>
                    <div className="text-sm text-muted-foreground">Pending Review</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-accent">0</div>
                    <div className="text-sm text-muted-foreground">Approved Today</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-foreground">0</div>
                    <div className="text-sm text-muted-foreground">Rejected Today</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </section>

          <section className="space-y-6" data-testid="section-pending-proposals">
            <h2 className="text-2xl font-bold">Pending Proposals</h2>
            
            {proposals.length === 0 ? (
              <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
                <CardContent className="p-12 text-center">
                  <Clock className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-semibold mb-2">No Pending Proposals</h3>
                  <p className="text-muted-foreground">
                    All proposals have been reviewed. New submissions will appear here.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {proposals.map((proposal) => (
                  <Card 
                    key={proposal.id} 
                    className="glass-card bg-card/50 backdrop-blur-sm border border-border/50"
                    data-testid={`card-proposal-${proposal.id}`}
                  >
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <CardTitle className="text-xl mb-2" data-testid={`text-proposal-title-${proposal.id}`}>
                            {proposal.title}
                          </CardTitle>
                          <div className="flex items-center space-x-3 text-sm text-muted-foreground">
                            <span>Proposed by: {proposal.proposedBy}</span>
                            <span>•</span>
                            <span>{new Date(proposal.createdAt).toLocaleDateString()}</span>
                            <Badge variant="secondary">
                              {proposal.status}
                            </Badge>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleExpanded(proposal.id)}
                          data-testid={`button-toggle-${proposal.id}`}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardHeader>
                    
                    {expandedProposals.includes(proposal.id) && (
                      <CardContent className="space-y-4">
                        <div>
                          <h4 className="font-semibold mb-2">Description</h4>
                          <p className="text-sm text-muted-foreground">{proposal.description}</p>
                        </div>
                        
                        <div>
                          <h4 className="font-semibold mb-2">Voting Options</h4>
                          <div className="flex flex-wrap gap-2">
                            {proposal.options.map((option, idx) => (
                              <Badge key={idx} variant="outline">{option}</Badge>
                            ))}
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div>
                            <span className="text-muted-foreground">Quorum Required:</span>
                            <span className="ml-2 font-medium">{proposal.quorumRequired}%</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Secret Vote Limit:</span>
                            <span className="ml-2 font-medium">{proposal.secretVoteLimit}%</span>
                          </div>
                        </div>
                        
                        <div className="flex justify-end space-x-2 pt-4 border-t border-border">
                          <Button
                            variant="outline"
                            onClick={() => rejectMutation.mutate(proposal.id)}
                            disabled={rejectMutation.isPending}
                            data-testid={`button-reject-${proposal.id}`}
                          >
                            <XCircle className="h-4 w-4 mr-2" />
                            Reject
                          </Button>
                          <Button
                            onClick={() => approveMutation.mutate(proposal.id)}
                            disabled={approveMutation.isPending}
                            data-testid={`button-approve-${proposal.id}`}
                          >
                            <CheckCircle className="h-4 w-4 mr-2" />
                            Approve
                          </Button>
                        </div>
                      </CardContent>
                    )}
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
