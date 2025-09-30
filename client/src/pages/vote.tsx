import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Sidebar } from "@/components/ui/sidebar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { 
  Vote as VoteIcon, 
  Users, 
  Clock, 
  CheckCircle, 
  Eye, 
  EyeOff,
  AlertTriangle,
  Plus,
  X
} from "lucide-react";
import { ReportDialog } from "@/components/ReportDialog";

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
  stats: {
    totalVotes: number;
    secretVotes: number;
    quorumMet: boolean;
    voteCounts: Record<string, number>;
  };
}

export default function Vote() {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const [selectedOption, setSelectedOption] = useState<string>("");
  const [isSecretVote, setIsSecretVote] = useState(false);
  const [votingBallotId, setVotingBallotId] = useState<string | null>(null);
  const [isProposalDialogOpen, setIsProposalDialogOpen] = useState(false);
  const [proposalTitle, setProposalTitle] = useState("");
  const [proposalDescription, setProposalDescription] = useState("");
  const [proposalOptions, setProposalOptions] = useState<string[]>(["", ""]);
  const [proposalEndsAt, setProposalEndsAt] = useState("");

  const { data: ballots, isLoading } = useQuery({
    queryKey: ["/api/ballots"],
    enabled: !!user,
  });

  const voteMutation = useMutation({
    mutationFn: async ({ ballotId, option, isSecret }: { ballotId: string, option: string, isSecret: boolean }) => {
      return apiRequest("POST", `/api/ballots/${ballotId}/vote`, { option, isSecret });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ballots"] });
      toast({
        title: "Vote Cast Successfully",
        description: "Your vote has been recorded.",
      });
      setVotingBallotId(null);
      setSelectedOption("");
      setIsSecretVote(false);
    },
    onError: (error: any) => {
      toast({
        title: "Voting Failed",
        description: error.message || "Unable to cast vote. Please try again.",
        variant: "destructive"
      });
    }
  });

  const createProposalMutation = useMutation({
    mutationFn: async (proposalData: any) => {
      return apiRequest("POST", "/api/ballots", proposalData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ballots"] });
      toast({
        title: "Proposal Submitted",
        description: "Your proposal has been submitted and is awaiting admin approval before it becomes active.",
      });
      setIsProposalDialogOpen(false);
      setProposalTitle("");
      setProposalDescription("");
      setProposalOptions(["", ""]);
      setProposalEndsAt("");
    },
    onError: (error: any) => {
      toast({
        title: "Submission Failed",
        description: error.message || "Unable to submit proposal. Please try again.",
        variant: "destructive"
      });
    }
  });

  const handleAddOption = () => {
    setProposalOptions([...proposalOptions, ""]);
  };

  const handleRemoveOption = (index: number) => {
    if (proposalOptions.length > 2) {
      setProposalOptions(proposalOptions.filter((_, i) => i !== index));
    }
  };

  const handleOptionChange = (index: number, value: string) => {
    const newOptions = [...proposalOptions];
    newOptions[index] = value;
    setProposalOptions(newOptions);
  };

  const handleCreateProposal = () => {
    const validOptions = proposalOptions.filter(opt => opt.trim() !== "");
    
    if (!proposalTitle.trim()) {
      toast({
        title: "Title Required",
        description: "Please enter a proposal title.",
        variant: "destructive"
      });
      return;
    }
    
    if (!proposalDescription.trim()) {
      toast({
        title: "Description Required",
        description: "Please enter a proposal description.",
        variant: "destructive"
      });
      return;
    }
    
    if (validOptions.length < 2) {
      toast({
        title: "Options Required",
        description: "Please provide at least 2 voting options.",
        variant: "destructive"
      });
      return;
    }

    createProposalMutation.mutate({
      title: proposalTitle,
      description: proposalDescription,
      options: validOptions,
      endsAt: proposalEndsAt || null,
      status: "pending",
      quorumRequired: 70,
      secretVoteLimit: 20
    });
  };

  const handleVote = (ballotId: string) => {
    if (!selectedOption) {
      toast({
        title: "No Option Selected",
        description: "Please select an option before voting.",
        variant: "destructive"
      });
      return;
    }

    voteMutation.mutate({
      ballotId,
      option: selectedOption,
      isSecret: isSecretVote
    });
  };

  if (!user || !profile) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p>Please log in to access voting.</p>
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

  const activeBallots = (ballots as Ballot[])?.filter((b: Ballot) => b.status === "active") || [];
  const completedBallots = (ballots as Ballot[])?.filter((b: Ballot) => b.status === "completed") || [];

  const canVote = profile.subscriptionStatus === "active";
  const canPropose = profile.currentLevel >= 6;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="flex pt-16">
        <Sidebar />
        
        <main className="flex-1 md:ml-64 p-6 space-y-8">
          {/* Header */}
          <section className="space-y-4" data-testid="section-vote-header">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold">Community Voting</h1>
                <p className="text-muted-foreground">
                  Participate in collective decision-making
                </p>
              </div>
              
              {canPropose && (
                <Dialog open={isProposalDialogOpen} onOpenChange={setIsProposalDialogOpen}>
                  <DialogTrigger asChild>
                    <Button data-testid="button-create-proposal">
                      <Plus className="h-4 w-4 mr-2" />
                      Create Proposal
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>Create New Proposal</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="proposal-title">Title</Label>
                        <Input
                          id="proposal-title"
                          placeholder="Enter proposal title"
                          value={proposalTitle}
                          onChange={(e) => setProposalTitle(e.target.value)}
                          data-testid="input-proposal-title"
                        />
                      </div>
                      
                      <div>
                        <Label htmlFor="proposal-description">Description</Label>
                        <Textarea
                          id="proposal-description"
                          placeholder="Describe your proposal in detail"
                          value={proposalDescription}
                          onChange={(e) => setProposalDescription(e.target.value)}
                          rows={4}
                          data-testid="textarea-proposal-description"
                        />
                      </div>
                      
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <Label>Voting Options</Label>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={handleAddOption}
                            data-testid="button-add-option"
                          >
                            <Plus className="h-4 w-4 mr-1" />
                            Add Option
                          </Button>
                        </div>
                        <div className="space-y-2">
                          {proposalOptions.map((option, index) => (
                            <div key={index} className="flex items-center space-x-2">
                              <Input
                                placeholder={`Option ${index + 1}`}
                                value={option}
                                onChange={(e) => handleOptionChange(index, e.target.value)}
                                data-testid={`input-option-${index}`}
                              />
                              {proposalOptions.length > 2 && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleRemoveOption(index)}
                                  data-testid={`button-remove-option-${index}`}
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                      
                      <div>
                        <Label htmlFor="proposal-ends-at">End Date (Optional)</Label>
                        <Input
                          id="proposal-ends-at"
                          type="datetime-local"
                          value={proposalEndsAt}
                          onChange={(e) => setProposalEndsAt(e.target.value)}
                          data-testid="input-proposal-ends-at"
                        />
                      </div>
                      
                      <div className="flex justify-end space-x-2 pt-4">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setIsProposalDialogOpen(false)}
                          data-testid="button-cancel-proposal"
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          onClick={handleCreateProposal}
                          disabled={createProposalMutation.isPending}
                          data-testid="button-submit-proposal"
                        >
                          {createProposalMutation.isPending ? "Submitting..." : "Submit Proposal"}
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              )}
            </div>

            {/* Voting Status */}
            <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
              <CardContent className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="text-center">
                    <div className="flex items-center justify-center space-x-2 mb-2">
                      <VoteIcon className="h-5 w-5 text-primary" />
                      <span className="text-lg font-semibold">Voting Rights</span>
                    </div>
                    <Badge variant={canVote ? "default" : "destructive"} data-testid="badge-voting-status">
                      {canVote ? "Active" : "Subscription Required"}
                    </Badge>
                  </div>
                  
                  <div className="text-center">
                    <div className="flex items-center justify-center space-x-2 mb-2">
                      <Users className="h-5 w-5 text-accent" />
                      <span className="text-lg font-semibold">Level Status</span>
                    </div>
                    <Badge variant={canPropose ? "default" : "secondary"} data-testid="badge-proposal-status">
                      {canPropose ? "Can Propose" : `Level ${profile.currentLevel}/6`}
                    </Badge>
                  </div>
                  
                  <div className="text-center">
                    <div className="flex items-center justify-center space-x-2 mb-2">
                      <Clock className="h-5 w-5 text-muted-foreground" />
                      <span className="text-lg font-semibold">Active Votes</span>
                    </div>
                    <div className="text-2xl font-bold text-foreground" data-testid="text-active-votes-count">
                      {activeBallots.length}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </section>

          {/* Voting Tabs */}
          <Tabs defaultValue="active" className="space-y-6">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="active" data-testid="tab-active-votes">
                Active Votes ({activeBallots.length})
              </TabsTrigger>
              <TabsTrigger value="completed" data-testid="tab-completed-votes">
                Completed ({completedBallots.length})
              </TabsTrigger>
            </TabsList>

            {/* Active Votes */}
            <TabsContent value="active" className="space-y-6">
              {!canVote && (
                <Card className="glass-card bg-destructive/10 backdrop-blur-sm border border-destructive/20">
                  <CardContent className="p-6">
                    <div className="flex items-center space-x-3">
                      <AlertTriangle className="h-6 w-6 text-destructive" />
                      <div>
                        <h3 className="font-semibold text-destructive">Subscription Required</h3>
                        <p className="text-sm text-muted-foreground">
                          You need an active subscription to vote on proposals. You can still view ongoing votes.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {activeBallots.length === 0 ? (
                <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
                  <CardContent className="p-6 text-center">
                    <VoteIcon className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="font-semibold mb-2">No Active Votes</h3>
                    <p className="text-muted-foreground">
                      There are no active proposals at the moment. Check back later or create your own proposal.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                activeBallots.map((ballot: Ballot) => {
                  const isVoting = votingBallotId === ballot.id;
                  const quorumProgress = (ballot.stats.totalVotes / 64) * 100; // Mock total eligible voters
                  const secretVotePercent = ballot.stats.totalVotes > 0 ? (ballot.stats.secretVotes / ballot.stats.totalVotes) * 100 : 0;
                  
                  return (
                    <Card key={ballot.id} className="glass-card bg-card/50 backdrop-blur-sm border border-border/50" data-testid={`card-ballot-${ballot.id}`}>
                      <CardContent className="p-6 space-y-4">
                        <div className="space-y-2">
                          <div className="flex items-start justify-between">
                            <h3 className="text-xl font-semibold flex-1" data-testid={`text-ballot-title-${ballot.id}`}>
                              {ballot.title}
                            </h3>
                            <ReportDialog contentType="ballot" contentId={ballot.id} />
                          </div>
                          <p className="text-muted-foreground">
                            {ballot.description}
                          </p>
                          <div className="flex items-center gap-4 text-sm text-muted-foreground">
                            <span>By {ballot.proposedBy}</span>
                            <span>•</span>
                            <span>Quorum: {ballot.quorumRequired}%</span>
                            <span>•</span>
                            <span className={ballot.stats.quorumMet ? "text-primary" : "text-muted-foreground"}>
                              {ballot.stats.quorumMet ? "Quorum Met" : "Quorum Pending"}
                            </span>
                          </div>
                        </div>

                        {/* Quorum Progress */}
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span>Participation ({ballot.stats.totalVotes} votes)</span>
                            <span className={quorumProgress >= ballot.quorumRequired ? "text-primary" : "text-muted-foreground"}>
                              {quorumProgress.toFixed(1)}%
                            </span>
                          </div>
                          <Progress 
                            value={Math.min(quorumProgress, 100)} 
                            className="h-2"
                          />
                        </div>

                        {/* Secret Vote Indicator */}
                        {ballot.stats.secretVotes > 0 && (
                          <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                            <EyeOff className="h-4 w-4" />
                            <span>
                              {ballot.stats.secretVotes} secret votes ({secretVotePercent.toFixed(1)}% of total)
                            </span>
                          </div>
                        )}

                        {/* Voting Interface */}
                        {canVote && !isVoting && (
                          <Button 
                            onClick={() => setVotingBallotId(ballot.id)}
                            className="w-full"
                            data-testid={`button-vote-${ballot.id}`}
                          >
                            Cast Your Vote
                          </Button>
                        )}

                        {isVoting && (
                          <div className="space-y-4 p-4 bg-secondary/20 rounded-lg border border-border">
                            <h4 className="font-semibold">Select Your Choice</h4>
                            
                            <RadioGroup value={selectedOption} onValueChange={setSelectedOption}>
                              {ballot.options.map((option, index) => (
                                <div key={index} className="flex items-center space-x-2">
                                  <RadioGroupItem value={option} id={`option-${index}`} />
                                  <Label htmlFor={`option-${index}`} className="flex-1">
                                    {option}
                                  </Label>
                                </div>
                              ))}
                            </RadioGroup>

                            {/* Secret Vote Option */}
                            <div className="flex items-center space-x-2">
                              <Checkbox 
                                id="secret-vote"
                                checked={isSecretVote}
                                onCheckedChange={(checked) => setIsSecretVote(checked as boolean)}
                                disabled={secretVotePercent >= ballot.secretVoteLimit}
                              />
                              <Label htmlFor="secret-vote" className="text-sm">
                                Cast as secret vote
                                {secretVotePercent >= ballot.secretVoteLimit && (
                                  <span className="text-destructive ml-2">
                                    (Secret vote limit reached)
                                  </span>
                                )}
                              </Label>
                            </div>

                            <div className="flex space-x-2">
                              <Button 
                                onClick={() => handleVote(ballot.id)}
                                disabled={!selectedOption || voteMutation.isPending}
                                className="flex-1"
                                data-testid={`button-submit-vote-${ballot.id}`}
                              >
                                {voteMutation.isPending ? "Submitting..." : "Submit Vote"}
                              </Button>
                              <Button 
                                variant="outline"
                                onClick={() => {
                                  setVotingBallotId(null);
                                  setSelectedOption("");
                                  setIsSecretVote(false);
                                }}
                                data-testid={`button-cancel-vote-${ballot.id}`}
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        )}

                        {/* Vote Results Preview (for non-secret votes) */}
                        {ballot.stats.totalVotes > 0 && (
                          <div className="space-y-2">
                            <h4 className="font-semibold text-sm">Current Results (Public Votes Only)</h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              {ballot.options.map((option, index) => {
                                const votes = ballot.stats.voteCounts[option] || 0;
                                const percentage = ballot.stats.totalVotes > 0 ? (votes / ballot.stats.totalVotes) * 100 : 0;
                                
                                return (
                                  <div key={index} className="text-center p-3 bg-secondary/50 rounded-lg">
                                    <div className="text-sm font-medium">{option}</div>
                                    <div className="text-lg font-bold">{votes}</div>
                                    <div className="text-xs text-muted-foreground">{percentage.toFixed(1)}%</div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })
              )}
            </TabsContent>

            {/* Completed Votes */}
            <TabsContent value="completed" className="space-y-6">
              {completedBallots.length === 0 ? (
                <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
                  <CardContent className="p-6 text-center">
                    <CheckCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="font-semibold mb-2">No Completed Votes</h3>
                    <p className="text-muted-foreground">
                      Completed votes will appear here once they reach quorum or are finalized.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                completedBallots.map((ballot: Ballot) => (
                  <Card key={ballot.id} className="glass-card bg-card/50 backdrop-blur-sm border border-border/50 opacity-75">
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div className="space-y-2">
                          <h3 className="text-lg font-semibold">{ballot.title}</h3>
                          <p className="text-sm text-muted-foreground">{ballot.description}</p>
                          <div className="flex items-center space-x-2">
                            <CheckCircle className="h-4 w-4 text-primary" />
                            <span className="text-sm text-primary">Completed</span>
                          </div>
                        </div>
                        <Button variant="outline" size="sm">
                          View Results
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </TabsContent>
          </Tabs>
        </main>
      </div>
    </div>
  );
}
