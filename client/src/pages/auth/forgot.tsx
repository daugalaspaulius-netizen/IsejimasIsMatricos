import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Unlock, ArrowLeft, Mail } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: 'https://f100aa8d-7aec-4557-9a00-8161f4ce7a8d-00-11t1zeh1y4zct.riker.replit.dev/auth/reset'
      });

      if (error) {
        toast({
          title: "Klaida",
          description: error.message || "Nepavyko išsiųsti el. laiško. Patikrinkite el. pašto adresą.",
          variant: "destructive"
        });
      } else {
        setEmailSent(true);
        toast({
          title: "El. laiškas išsiųstas",
          description: "Patikrink el. paštą su nuoroda slaptažodžioatkūrimui.",
        });
      }
    } catch (error) {
      toast({
        title: "Klaida",
        description: "Įvyko nenumatyta klaida. Bandyk dar kartą.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-4">
          <div className="flex justify-center">
            <div className="w-16 h-16 bg-primary rounded-xl flex items-center justify-center matrix-glow">
              <Unlock className="h-8 w-8 text-primary-foreground" />
            </div>
          </div>
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              Exit Matrix
            </h1>
            <p className="text-muted-foreground">
              Atkurti slaptažodį
            </p>
          </div>
        </div>

        <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
          <CardHeader>
            <CardTitle>Pamiršai slaptažodį?</CardTitle>
            <CardDescription>
              {emailSent 
                ? "Patikrink savo el. paštą" 
                : "Įvesk el. pašto adresą ir atsiųsim slaptažodžio atstatymo nuorodą"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {emailSent ? (
              <div className="space-y-4">
                <div className="flex justify-center">
                  <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center">
                    <Mail className="h-8 w-8 text-primary" />
                  </div>
                </div>
                <p className="text-sm text-muted-foreground text-center">
                  Išsiuntėme el. laišką į <strong>{email}</strong> su nuoroda slaptažodžio atkūrimui. 
                  Patikrink ir savo šlamšto dėžutę.
                </p>
                <Button
                  onClick={() => setEmailSent(false)}
                  variant="outline"
                  className="w-full"
                  data-testid="button-send-again"
                >
                  Siųsti dar kartą
                </Button>
                <Button
                  onClick={() => window.location.href = '/auth'}
                  variant="ghost"
                  className="w-full"
                  data-testid="button-back-to-login"
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Grįžti į prisijungimą
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">El. paštas</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="tavo@pastas.lt"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    data-testid="input-email"
                  />
                </div>
                <Button 
                  type="submit" 
                  className="w-full matrix-glow" 
                  disabled={isLoading}
                  data-testid="button-submit"
                >
                  {isLoading ? "Siunčiama..." : "Siųsti atstatymo nuorodą"}
                </Button>
                <Button
                  type="button"
                  onClick={() => window.location.href = '/auth'}
                  variant="ghost"
                  className="w-full"
                  data-testid="button-back"
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Grįžti į prisijungimą
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
