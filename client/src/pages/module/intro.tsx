import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Sidebar } from "@/components/ui/sidebar";
import { VideoPlayer } from "@/components/ui/video-player";
import { useAuth } from "@/lib/auth";
import { 
  CheckCircle, 
  Lock, 
  Play, 
  BookOpen, 
  Users, 
  Trophy,
  ArrowRight
} from "lucide-react";
import { Link } from "wouter";

export default function IntroModule() {
  const { user, profile } = useAuth();

  if (!user || !profile) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p>Please log in to access learning modules.</p>
      </div>
    );
  }

  const modules = [
    {
      id: "welcome",
      title: "Welcome to the Matrix",
      description: "Introduction about the matrix, main goals, and why participation matters",
      points: 50,
      status: "completed",
      duration: "15:30"
    },
    {
      id: "collective-action",
      title: "Understanding Collective Action",
      description: "Learn how individual decisions create collective outcomes",
      points: 75,
      status: "current",
      duration: "22:15"
    },
    {
      id: "voting-mechanisms",
      title: "Voting Mechanisms",
      description: "Deep dive into different voting systems and their applications",
      points: 100,
      status: "locked",
      duration: "18:45",
      requiresLevel: 4
    },
    {
      id: "treasury-management",
      title: "Treasury & Resource Allocation",
      description: "Understanding transparent financial management",
      points: 125,
      status: "locked",
      duration: "25:20",
      requiresLevel: 6
    }
  ];

  const currentModule = modules.find(m => m.id === "collective-action");

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="flex pt-16">
        <Sidebar />
        
        <main className="flex-1 md:ml-64 p-6 space-y-8">
          {/* Module Header */}
          <section className="space-y-4" data-testid="section-module-header">
            <div className="flex items-center space-x-2 text-sm text-muted-foreground">
              <Link href="/" className="hover:text-foreground">Home</Link>
              <ArrowRight className="h-4 w-4" />
              <span>Learning Modules</span>
              <ArrowRight className="h-4 w-4" />
              <span className="text-foreground">Introduction</span>
            </div>
            
            <div className="space-y-2">
              <h1 className="text-3xl font-bold">Learning Journey</h1>
              <p className="text-muted-foreground">
                Build your understanding of collective decision-making and earn points to unlock new levels.
              </p>
            </div>

            {/* Progress Overview */}
            <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
              <CardContent className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-primary">1/4</div>
                    <div className="text-sm text-muted-foreground">Modules Completed</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-accent">50</div>
                    <div className="text-sm text-muted-foreground">Points Earned</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-foreground">25%</div>
                    <div className="text-sm text-muted-foreground">Course Progress</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </section>

          {/* Featured Video Module */}
          <section className="space-y-6" data-testid="section-featured-video">
            <h2 className="text-2xl font-bold">Current Module</h2>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <VideoPlayer
                title={currentModule?.title || "Understanding Collective Action"}
                description={currentModule?.description || "Learn how individual decisions create collective outcomes"}
                thumbnailUrl="https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&h=450"
                videoUrl="/placeholder-video.mp4"
                points={currentModule?.points || 75}
                onComplete={() => {
                  // Handle module completion
                  console.log("Module completed!");
                }}
              />

              {/* Module Details */}
              <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
                <CardContent className="p-6 space-y-4">
                  <h3 className="text-lg font-semibold">What You'll Learn</h3>
                  
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li className="flex items-start space-x-2">
                      <CheckCircle className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                      <span>How individual choices impact collective outcomes</span>
                    </li>
                    <li className="flex items-start space-x-2">
                      <CheckCircle className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                      <span>The importance of participation in decision-making</span>
                    </li>
                    <li className="flex items-start space-x-2">
                      <CheckCircle className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                      <span>Basic principles of collective governance</span>
                    </li>
                    <li className="flex items-start space-x-2">
                      <CheckCircle className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                      <span>Real-world examples and case studies</span>
                    </li>
                  </ul>

                  <div className="pt-4 border-t border-border">
                    <div className="flex justify-between text-sm">
                      <span>Module Progress</span>
                      <span className="text-accent">0%</span>
                    </div>
                    <Progress value={0} className="mt-2" />
                  </div>

                  <Button className="w-full matrix-glow" data-testid="button-continue-learning">
                    Continue Learning
                  </Button>
                </CardContent>
              </Card>
            </div>
          </section>

          {/* Module List */}
          <section className="space-y-6" data-testid="section-module-list">
            <h2 className="text-2xl font-bold">All Modules</h2>
            
            <div className="grid gap-4">
              {modules.map((module) => (
                <Card 
                  key={module.id} 
                  className={`glass-card bg-card/50 backdrop-blur-sm border border-border/50 transition-all ${
                    module.status === "current" ? "ring-2 ring-accent" : ""
                  } ${
                    module.status === "locked" ? "opacity-60" : "hover:bg-card/70"
                  }`}
                  data-testid={`card-module-${module.id}`}
                >
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                          module.status === "completed" ? "bg-primary" :
                          module.status === "current" ? "bg-accent" :
                          "bg-secondary"
                        }`}>
                          {module.status === "completed" ? (
                            <CheckCircle className="h-6 w-6 text-primary-foreground" />
                          ) : module.status === "current" ? (
                            <Play className="h-6 w-6 text-accent-foreground" />
                          ) : (
                            <Lock className="h-6 w-6 text-muted-foreground" />
                          )}
                        </div>
                        
                        <div className="space-y-1">
                          <h3 className="font-semibold" data-testid={`text-module-title-${module.id}`}>
                            {module.title}
                          </h3>
                          <p className="text-sm text-muted-foreground">
                            {module.description}
                          </p>
                          <div className="flex items-center space-x-4 text-xs text-muted-foreground">
                            <span>{module.duration}</span>
                            <span>+{module.points} points</span>
                            {module.requiresLevel && (
                              <span>Level {module.requiresLevel} required</span>
                            )}
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-2">
                        <div className={`px-3 py-1 rounded-full text-xs font-medium ${
                          module.status === "completed" ? "bg-primary/20 text-primary" :
                          module.status === "current" ? "bg-accent/20 text-accent" :
                          "bg-secondary text-muted-foreground"
                        }`}>
                          {module.status === "completed" ? "Completed" :
                           module.status === "current" ? "In Progress" :
                           "Locked"}
                        </div>
                        
                        {module.status !== "locked" && (
                          <Button 
                            size="sm" 
                            variant={module.status === "current" ? "default" : "outline"}
                            data-testid={`button-module-${module.id}`}
                          >
                            {module.status === "completed" ? "Review" : "Start"}
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          {/* Weekly Challenge */}
          <section className="space-y-6" data-testid="section-weekly-challenge">
            <h2 className="text-2xl font-bold">Weekly Challenge</h2>
            
            <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-gradient-to-r from-primary to-accent rounded-full flex items-center justify-center">
                      <Trophy className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h3 className="font-semibold">Invite 3 New Members</h3>
                      <p className="text-sm text-muted-foreground">
                        Help grow our community and earn bonus points
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-accent">1/3</div>
                    <div className="text-xs text-muted-foreground">Progress</div>
                  </div>
                </div>
                
                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span>Challenge Progress</span>
                    <span className="text-accent">33%</span>
                  </div>
                  <Progress value={33} className="h-2" />
                  <div className="flex justify-between items-center">
                    <p className="text-xs text-muted-foreground">
                      Reward: 200 points + special badge
                    </p>
                    <Button size="sm" variant="outline" data-testid="button-invite-friends">
                      Invite Friends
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
