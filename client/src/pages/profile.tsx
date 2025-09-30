import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sidebar } from "@/components/ui/sidebar";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { 
  User, 
  Award, 
  Share2,
  Copy,
  CheckCircle
} from "lucide-react";

export default function Profile() {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  if (!user || !profile) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p>Please log in to view your profile.</p>
      </div>
    );
  }

  const referralCode = (profile as any).referralCode || user.username;
  const inviteLink = `${window.location.origin}/?ref=${referralCode}`;

  const copyInviteLink = () => {
    navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    toast({
      title: "Copied!",
      description: "Invite link copied to clipboard.",
    });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="flex pt-16">
        <Sidebar />
        
        <main className="flex-1 md:ml-64 p-6 space-y-8">
          <section className="space-y-4" data-testid="section-profile-header">
            <h1 className="text-3xl font-bold">My Profile</h1>
            <p className="text-muted-foreground">
              Manage your account and referral settings
            </p>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* User Info */}
            <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <User className="h-5 w-5" />
                  <span>Account Information</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label>Username</Label>
                  <Input value={user.username} disabled data-testid="input-username" />
                </div>
                <div>
                  <Label>Email</Label>
                  <Input value={user.email} disabled data-testid="input-email" />
                </div>
                <div>
                  <Label>Display Name</Label>
                  <Input 
                    value={profile.displayName || user.username} 
                    disabled 
                    data-testid="input-display-name"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Stats */}
            <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Award className="h-5 w-5" />
                  <span>Your Stats</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-4 bg-secondary/20 rounded-lg">
                    <div className="text-2xl font-bold text-primary" data-testid="text-total-points">
                      {profile.totalPoints}
                    </div>
                    <div className="text-sm text-muted-foreground">Total Points</div>
                  </div>
                  <div className="text-center p-4 bg-secondary/20 rounded-lg">
                    <div className="text-2xl font-bold text-accent" data-testid="text-current-level">
                      {profile.currentLevel}
                    </div>
                    <div className="text-sm text-muted-foreground">Current Level</div>
                  </div>
                </div>
                <div className="text-center p-4 bg-secondary/20 rounded-lg">
                  <div className="text-lg font-bold text-foreground">
                    {profile.subscriptionStatus === "active" ? "Active" : "Inactive"}
                  </div>
                  <div className="text-sm text-muted-foreground">Subscription Status</div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Referral Section */}
          <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Share2 className="h-5 w-5" />
                <span>Referral Program</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Invite friends to join the community and earn bonus points when they sign up!
              </p>
              
              <div>
                <Label htmlFor="referral-code">Your Referral Code</Label>
                <div className="flex items-center space-x-2 mt-2">
                  <Input
                    id="referral-code"
                    value={referralCode}
                    readOnly
                    className="font-mono"
                    data-testid="input-referral-code"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="invite-link">Your Invite Link</Label>
                <div className="flex items-center space-x-2 mt-2">
                  <Input
                    id="invite-link"
                    value={inviteLink}
                    readOnly
                    className="font-mono text-sm"
                    data-testid="input-invite-link"
                  />
                  <Button
                    onClick={copyInviteLink}
                    variant="outline"
                    className="flex-shrink-0"
                    data-testid="button-copy-invite-link"
                  >
                    {copied ? (
                      <>
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4 mr-2" />
                        Copy Link
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <div className="bg-primary/10 border border-primary/20 rounded-lg p-4">
                <h4 className="font-semibold text-primary mb-2">How it works</h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• Share your unique invite link with friends</li>
                  <li>• When they sign up, you both earn bonus points</li>
                  <li>• Help grow the community and unlock rewards</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  );
}
