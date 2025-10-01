import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Unlock, CheckCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [noSession, setNoSession] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    let sessionTimeout: NodeJS.Timeout;

    const checkSession = async () => {
      const hash = window.location.hash;
      const hasRecoveryToken = hash.includes('type=recovery') || hash.includes('access_token');

      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setIsReady(true);
      } else if (!hasRecoveryToken) {
        sessionTimeout = setTimeout(() => {
          setNoSession(true);
        }, 2000);
      }
    };

    checkSession();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        clearTimeout(sessionTimeout);
        setIsReady(true);
        setNoSession(false);
      }
    });

    return () => {
      clearTimeout(sessionTimeout);
      authListener?.subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      toast({
        title: "Slaptažodžiai nesutampa",
        description: "Įsitikink, kad abu slaptažodžiai yra vienodi.",
        variant: "destructive"
      });
      return;
    }

    if (password.length < 6) {
      toast({
        title: "Slaptažodis per trumpas",
        description: "Slaptažodis turi būti bent 6 simbolių.",
        variant: "destructive"
      });
      return;
    }

    setIsLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({ 
        password: password 
      });

      if (error) {
        toast({
          title: "Klaida",
          description: error.message || "Nepavyko pakeisti slaptažodžio. Bandyk dar kartą.",
          variant: "destructive"
        });
      } else {
        setIsSuccess(true);
        toast({
          title: "Slaptažodis pakeistas",
          description: "Dabar gali prisijungti su nauju slaptažodžiu.",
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
              Nustatyti naują slaptažodį
            </p>
          </div>
        </div>

        <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
          <CardHeader>
            <CardTitle>
              {isSuccess ? "Slaptažodis pakeistas!" : "Naujas slaptažodis"}
            </CardTitle>
            <CardDescription>
              {isSuccess 
                ? "Sėkmingai atnaujinai slaptažodį" 
                : "Įvesk naują slaptažodį savo paskyrui"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {noSession ? (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground text-center">
                  Šis puslapis prieinamas tik per slaptažodžio atstatymo nuorodą, kurią gavai el. paštu.
                </p>
                <p className="text-sm text-muted-foreground text-center">
                  Jei dar negavai el. laiško, grįžk į slaptažodžio atkūrimo puslapį ir išsiųsk nuorodą iš naujo.
                </p>
                <Button
                  onClick={() => window.location.href = '/auth/forgot'}
                  variant="outline"
                  className="w-full"
                  data-testid="button-go-to-forgot"
                >
                  Grįžti į slaptažodžio atkūrimą
                </Button>
                <Button
                  onClick={() => window.location.href = '/auth'}
                  variant="ghost"
                  className="w-full"
                  data-testid="button-go-to-auth"
                >
                  Grįžti į prisijungimą
                </Button>
              </div>
            ) : !isReady ? (
              <div className="space-y-4 text-center">
                <p className="text-sm text-muted-foreground">
                  Kraunama...
                </p>
              </div>
            ) : isSuccess ? (
              <div className="space-y-4">
                <div className="flex justify-center">
                  <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center">
                    <CheckCircle className="h-8 w-8 text-primary" />
                  </div>
                </div>
                <p className="text-sm text-muted-foreground text-center">
                  Tavo slaptažodis sėkmingai pakeistas. Dabar gali prisijungti su nauju slaptažodžiu.
                </p>
                <Button
                  onClick={() => window.location.href = '/auth'}
                  className="w-full matrix-glow"
                  data-testid="button-go-to-login"
                >
                  Eiti į prisijungimą
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="password">Naujas slaptažodis</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    data-testid="input-password"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirm-password">Pakartok slaptažodį</Label>
                  <Input
                    id="confirm-password"
                    type="password"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={6}
                    data-testid="input-confirm-password"
                  />
                </div>
                <Button 
                  type="submit" 
                  className="w-full matrix-glow" 
                  disabled={isLoading}
                  data-testid="button-submit"
                >
                  {isLoading ? "Išsaugoma..." : "Išsaugoti naują slaptažodį"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
