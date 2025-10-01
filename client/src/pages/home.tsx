import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Sidebar } from "@/components/ui/sidebar";
import { useAuth } from "@/lib/auth";
import { 
  Coins, 
  Trophy, 
  Vote, 
  Vault, 
  Users, 
  Play,
  CheckCircle,
  Lock,
  TrendingUp
} from "lucide-react";
import { Link } from "wouter";

interface DashboardStats {
  totalVotes: number;
  treasuryBalance: number;
  monthlyContributions: number;
}

interface ActivityItem {
  id: string;
  userName: string;
  action: string;
  points?: number;
  timestamp: string;
  userInitials: string;
}

export default function Home() {
  const { user, profile } = useAuth();

  const { data: stats } = useQuery({
    queryKey: ["/api/treasury"],
    enabled: !!user,
  });

  const { data: ballots } = useQuery({
    queryKey: ["/api/ballots"],
    enabled: !!user,
  });

  const { data: leaderboard } = useQuery({
    queryKey: ["/api/leaderboard"],
    enabled: !!user,
  });

  // Mock activity data - in production this would come from API
  const recentActivity: ActivityItem[] = [
    {
      id: "1",
      userName: "Maria Lopez",
      action: "completed the \"Advanced Governance\" module and earned",
      points: 150,
      timestamp: "2 hours ago",
      userInitials: "ML"
    },
    {
      id: "2",
      userName: "Thomas Chen",
      action: "proposed a new vote: \"Community Guidelines Update\"",
      timestamp: "4 hours ago",
      userInitials: "TC"
    },
    {
      id: "3",
      userName: "Anna Rodriguez",
      action: "reached Level 8 and unlocked proposal creation",
      timestamp: "6 hours ago",
      userInitials: "AR"
    }
  ];

  if (!user || !profile) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <div className="pt-16">
          {/* Hero Section for non-authenticated users */}
          <section className="relative h-96 flex items-center justify-center bg-gradient-to-r from-secondary via-background to-secondary">
            <div className="text-center space-y-6 max-w-4xl px-6">
              <h1 className="text-5xl md:text-7xl font-bold bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">
                Exit the Matrix
              </h1>
              <p className="text-xl md:text-2xl text-muted-foreground max-w-2xl mx-auto">
                Join a community that makes collective decisions, allocates resources transparently, and builds the future together.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link href="/auth">
                  <Button size="lg" className="matrix-glow" data-testid="button-start-journey">
                    Start Your Journey
                  </Button>
                </Link>
                <Button variant="outline" size="lg" data-testid="button-learn-more">
                  Learn More
                </Button>
              </div>
            </div>
          </section>
        </div>
      </div>
    );
  }

  const activeBallots = (ballots as any[])?.filter((b: any) => b.status === "active")?.slice(0, 2) || [];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="flex pt-16">
        <Sidebar />
        
        {/* Main Content */}
        <main className="flex-1 md:ml-64 p-6 space-y-8">
          {/* Dashboard Overview Cards */}
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6" data-testid="section-dashboard-cards">
            {/* Points Card */}
            <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Points</p>
                    <p className="text-3xl font-bold text-primary" data-testid="text-total-points">
                      {((profile as any).points || 0).toLocaleString()}
                    </p>
                    <p className="text-xs text-muted-foreground">+50 this week</p>
                  </div>
                  <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center">
                    <Coins className="text-primary h-6 w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Level Card */}
            <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
              <CardContent className="p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Current Level</p>
                    <p className="text-3xl font-bold text-accent" data-testid="text-current-level">
                      {(profile as any).level || 1}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {((profile as any).level || 1) >= 6 ? "Voting enabled" : "Level 6 for voting"}
                    </p>
                  </div>
                  <div className="w-12 h-12 bg-accent/20 rounded-xl flex items-center justify-center">
                    <Trophy className="text-accent h-6 w-6" />
                  </div>
                </div>
                <Link href="/account">
                  <Button variant="outline" size="sm" className="w-full" data-testid="button-view-profile">
                    View Profile
                  </Button>
                </Link>
              </CardContent>
            </Card>

            {/* Votes Cast Card */}
            <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Votes Cast</p>
                    <p className="text-3xl font-bold text-foreground" data-testid="text-votes-cast">23</p>
                    <p className="text-xs text-muted-foreground">This month</p>
                  </div>
                  <div className="w-12 h-12 bg-secondary rounded-xl flex items-center justify-center">
                    <Vote className="text-foreground h-6 w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Treasury Card */}
            <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Treasury</p>
                    <p className="text-3xl font-bold text-primary" data-testid="text-treasury-balance">
                      €{(stats as any)?.balance ? Number((stats as any).balance).toLocaleString() : "12.5K"}
                    </p>
                    <p className="text-xs text-muted-foreground">Available funds</p>
                  </div>
                  <div className="w-12 h-12 bg-primary/20 rounded-xl flex items-center justify-center">
                    <Vault className="text-primary h-6 w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </section>

          {/* Active Votes Section */}
          <section className="space-y-6" data-testid="section-active-votes">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold">Active Votes</h2>
              <Link href="/vote">
                <Button variant="outline" size="sm" data-testid="button-view-all-votes">
                  View All →
                </Button>
              </Link>
            </div>

            {activeBallots.length > 0 ? (
              activeBallots.map((ballot) => (
                <Card key={ballot.id} className="glass-card bg-card/50 backdrop-blur-sm border border-border/50" data-testid={`card-ballot-${ballot.id}`}>
                  <CardContent className="p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-2">
                        <h3 className="font-semibold text-lg" data-testid={`text-ballot-title-${ballot.id}`}>
                          {ballot.title}
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          {ballot.description}
                        </p>
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          <span>By {ballot.proposedBy}</span>
                          <span>5 days remaining</span>
                          <span>Participation: {ballot.stats?.totalVotes || 0}/64 (70%)</span>
                        </div>
                      </div>
                      <div className="flex flex-col gap-2">
                        <Link href={`/vote/${ballot.id}`}>
                          <Button size="sm" data-testid={`button-vote-${ballot.id}`}>
                            Vote Now
                          </Button>
                        </Link>
                        <Button variant="outline" size="sm" data-testid={`button-details-${ballot.id}`}>
                          View Details
                        </Button>
                      </div>
                    </div>

                    {/* Voting Progress */}
                    <div className="space-y-3">
                      <div className="flex justify-between text-sm">
                        <span>Progress to Quorum (70%)</span>
                        <span className="text-accent">70.3%</span>
                      </div>
                      <Progress value={70.3} className="h-2" />
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : (
              <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
                <CardContent className="p-6 text-center">
                  <p className="text-muted-foreground">No active votes at the moment.</p>
                </CardContent>
              </Card>
            )}
          </section>

          {/* Learning Journey */}
          <section className="space-y-6" data-testid="section-learning-journey">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold">Your Learning Journey</h2>
              <Link href="/module/intro">
                <Button variant="outline" size="sm" data-testid="button-go-to-learning">
                  Go to Learning →
                </Button>
              </Link>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Featured Module */}
              <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold">Introduction to the Matrix</h3>
                    <span className="bg-primary text-primary-foreground text-xs px-2 py-1 rounded-full">+50 pts</span>
                  </div>
                  
                  <div className="relative aspect-video bg-secondary rounded-lg overflow-hidden">
                    <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                      <Button size="lg" className="w-16 h-16 rounded-full" data-testid="button-play-intro-video">
                        <Play className="h-6 w-6 ml-1" />
                      </Button>
                    </div>
                    <div className="absolute bottom-3 left-3 bg-black/70 text-white px-2 py-1 rounded text-xs">
                      15:30
                    </div>
                  </div>
                  
                  <p className="text-sm text-muted-foreground">
                    Learn the fundamental concepts behind collective decision-making and why individual agency matters.
                  </p>
                  
                  <Link href="/module/intro">
                    <Button className="w-full matrix-glow" data-testid="button-start-module">
                      Start Module
                    </Button>
                  </Link>
                </CardContent>
              </Card>

              {/* Learning Progress */}
              <div className="space-y-4">
                <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
                  <CardContent className="p-6">
                    <h3 className="text-lg font-semibold mb-4">Learning Modules</h3>
                    
                    <div className="space-y-4">
                      {/* Completed Module */}
                      <div className="flex items-center justify-between p-3 bg-primary/10 rounded-lg border border-primary/20">
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
                            <CheckCircle className="h-4 w-4 text-primary-foreground" />
                          </div>
                          <div>
                            <div className="font-medium">Welcome to the Matrix</div>
                            <div className="text-xs text-muted-foreground">Completed</div>
                          </div>
                        </div>
                        <span className="text-primary text-sm font-medium">+50</span>
                      </div>

                      {/* Current Module */}
                      <div className="flex items-center justify-between p-3 bg-accent/10 rounded-lg border border-accent/20">
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 bg-accent rounded-full flex items-center justify-center">
                            <Play className="h-4 w-4 text-accent-foreground" />
                          </div>
                          <div>
                            <div className="font-medium">Understanding Collective Action</div>
                            <div className="text-xs text-muted-foreground">In progress</div>
                          </div>
                        </div>
                        <span className="text-accent text-sm font-medium">+75</span>
                      </div>

                      {/* Locked Module */}
                      <div className="flex items-center justify-between p-3 bg-secondary/50 rounded-lg opacity-60">
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 bg-secondary rounded-full flex items-center justify-center">
                            <Lock className="h-4 w-4 text-muted-foreground" />
                          </div>
                          <div>
                            <div className="font-medium">Voting Mechanisms</div>
                            <div className="text-xs text-muted-foreground">Requires Level 4</div>
                          </div>
                        </div>
                        <span className="text-muted-foreground text-sm font-medium">+100</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </section>

          {/* Community Activity */}
          <section className="space-y-6" data-testid="section-community-activity">
            <h2 className="text-2xl font-bold">Community Activity</h2>
            
            <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
              <CardContent className="p-6 space-y-6">
                {recentActivity.map((activity) => (
                  <div key={activity.id} className="flex space-x-4" data-testid={`activity-${activity.id}`}>
                    <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-bold text-primary-foreground">
                        {activity.userInitials}
                      </span>
                    </div>
                    <div className="flex-1">
                      <p className="text-sm">
                        <span className="font-medium">{activity.userName}</span>{" "}
                        <span className="text-muted-foreground">{activity.action}</span>
                        {activity.points && (
                          <span className="text-accent font-medium"> {activity.points} points</span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">{activity.timestamp}</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </section>
        </main>
      </div>
    </div>
  );
}
