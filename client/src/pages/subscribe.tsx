import { useState, useEffect } from "react";
import { useStripe, Elements, PaymentElement, useElements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sidebar } from "@/components/ui/sidebar";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { 
  Crown, 
  Check, 
  Vote, 
  Users, 
  Shield,
  Star,
  Zap
} from "lucide-react";

// Make sure to call `loadStripe` outside of a component's render to avoid
// recreating the `Stripe` object on every render.
if (!import.meta.env.VITE_STRIPE_PUBLIC_KEY) {
  throw new Error('Missing required Stripe key: VITE_STRIPE_PUBLIC_KEY');
}
const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLIC_KEY);

const SubscribeForm = () => {
  const stripe = useStripe();
  const elements = useElements();
  const { toast } = useToast();
  const { refreshProfile } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!stripe || !elements) {
      return;
    }

    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: window.location.origin,
      },
    });

    if (error) {
      toast({
        title: "Payment Failed",
        description: error.message,
        variant: "destructive",
      });
    } else {
      toast({
        title: "Subscription Activated!",
        description: "Welcome to the community! You now have voting rights.",
      });
      await refreshProfile();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6" data-testid="form-subscribe">
      <PaymentElement />
      <Button 
        type="submit" 
        className="w-full matrix-glow" 
        disabled={!stripe}
        data-testid="button-subscribe-submit"
      >
        Activate Subscription
      </Button>
    </form>
  );
};

export default function Subscribe() {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const [clientSecret, setClientSecret] = useState("");
  const [selectedPlan, setSelectedPlan] = useState<string>("basic");
  const [isLoading, setIsLoading] = useState(false);

  const subscriptionPlans = [
    {
      id: "basic",
      name: "Basic Supporter",
      price: 1,
      features: [
        "Voting rights on all proposals",
        "Access to community discussions",
        "Monthly treasury reports",
        "Basic support"
      ],
      icon: Vote,
      popular: false
    },
    {
      id: "standard",
      name: "Active Member",
      price: 3,
      features: [
        "All Basic features",
        "Priority in proposal reviews",
        "Early access to new features",
        "Community badges",
        "Enhanced support"
      ],
      icon: Users,
      popular: true
    },
    {
      id: "premium",
      name: "Community Leader",
      price: 5,
      features: [
        "All Standard features",
        "Influence on platform direction",
        "Special recognition",
        "Direct access to team",
        "Premium support"
      ],
      icon: Crown,
      popular: false
    }
  ];

  useEffect(() => {
    if (user && selectedPlan) {
      setIsLoading(true);
      // Create subscription as soon as the page loads with selected plan
      apiRequest("POST", "/api/create-subscription", { 
        planId: selectedPlan,
        amount: subscriptionPlans.find(p => p.id === selectedPlan)?.price || 3
      })
        .then((res) => res.json())
        .then((data) => {
          setClientSecret(data.clientSecret);
        })
        .catch((error) => {
          toast({
            title: "Error",
            description: "Failed to initialize subscription. Please try again.",
            variant: "destructive"
          });
        })
        .finally(() => {
          setIsLoading(false);
        });
    }
  }, [user, selectedPlan]);

  if (!user || !profile) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p>Please log in to access subscription options.</p>
      </div>
    );
  }

  // If user already has active subscription
  if (profile.subscriptionStatus === "active") {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <div className="flex pt-16">
          <Sidebar />
          
          <main className="flex-1 md:ml-64 p-6 space-y-8">
            <section className="space-y-4" data-testid="section-active-subscription">
              <h1 className="text-3xl font-bold">Subscription Active</h1>
              
              <Card className="glass-card bg-primary/10 backdrop-blur-sm border border-primary/20 max-w-md">
                <CardContent className="p-6 text-center">
                  <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center mx-auto mb-4">
                    <Check className="h-8 w-8 text-primary-foreground" />
                  </div>
                  <h2 className="text-xl font-bold text-primary mb-2">Subscription Active</h2>
                  <p className="text-muted-foreground mb-4">
                    You have full access to all community features including voting rights.
                  </p>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Plan:</span>
                      <span className="font-medium">Premium - €{profile.subscriptionAmount}/month</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>Status:</span>
                      <Badge className="bg-primary text-primary-foreground">Active</Badge>
                    </div>
                  </div>
                  <Button variant="outline" className="w-full mt-4" data-testid="button-manage-subscription">
                    Manage Subscription
                  </Button>
                </CardContent>
              </Card>
            </section>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="flex pt-16">
        <Sidebar />
        
        <main className="flex-1 md:ml-64 p-6 space-y-8">
          {/* Header */}
          <section className="space-y-4" data-testid="section-subscribe-header">
            <div className="text-center space-y-2">
              <h1 className="text-3xl font-bold">Join the Community</h1>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                Subscribe to unlock voting rights and participate in collective decision-making. 
                Your contribution helps fund platform development and community growth.
              </p>
            </div>
          </section>

          {/* Subscription Plans */}
          <section className="space-y-6" data-testid="section-subscription-plans">
            <h2 className="text-2xl font-bold text-center">Choose Your Plan</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
              {subscriptionPlans.map((plan) => {
                const Icon = plan.icon;
                const isSelected = selectedPlan === plan.id;
                
                return (
                  <Card 
                    key={plan.id}
                    className={`glass-card backdrop-blur-sm border cursor-pointer transition-all ${
                      isSelected 
                        ? "border-primary bg-primary/10 ring-2 ring-primary" 
                        : "border-border/50 bg-card/50 hover:bg-card/70"
                    } ${plan.popular ? "relative" : ""}`}
                    onClick={() => setSelectedPlan(plan.id)}
                    data-testid={`card-plan-${plan.id}`}
                  >
                    {plan.popular && (
                      <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                        <Badge className="bg-accent text-accent-foreground">
                          <Star className="h-3 w-3 mr-1" />
                          Most Popular
                        </Badge>
                      </div>
                    )}
                    
                    <CardHeader className="text-center">
                      <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${
                        isSelected ? "bg-primary" : "bg-secondary"
                      }`}>
                        <Icon className={`h-8 w-8 ${
                          isSelected ? "text-primary-foreground" : "text-foreground"
                        }`} />
                      </div>
                      <CardTitle className="text-xl">{plan.name}</CardTitle>
                      <div className="space-y-1">
                        <div className="text-3xl font-bold">
                          €{plan.price}
                          <span className="text-base font-normal text-muted-foreground">/month</span>
                        </div>
                      </div>
                    </CardHeader>
                    
                    <CardContent>
                      <ul className="space-y-3">
                        {plan.features.map((feature, index) => (
                          <li key={index} className="flex items-start space-x-2">
                            <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                            <span className="text-sm">{feature}</span>
                          </li>
                        ))}
                      </ul>
                      
                      <Button 
                        className={`w-full mt-6 ${
                          isSelected ? "matrix-glow" : ""
                        }`} 
                        variant={isSelected ? "default" : "outline"}
                        onClick={() => setSelectedPlan(plan.id)}
                        data-testid={`button-select-plan-${plan.id}`}
                      >
                        {isSelected ? "Selected" : "Select Plan"}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </section>

          {/* Payment Form */}
          {selectedPlan && (
            <section className="space-y-6 max-w-md mx-auto" data-testid="section-payment-form">
              <h2 className="text-2xl font-bold text-center">Complete Your Subscription</h2>
              
              <Card className="glass-card bg-card/50 backdrop-blur-sm border border-border/50">
                <CardHeader>
                  <CardTitle className="text-center">
                    {subscriptionPlans.find(p => p.id === selectedPlan)?.name}
                  </CardTitle>
                  <div className="text-center text-2xl font-bold">
                    €{subscriptionPlans.find(p => p.id === selectedPlan)?.price}/month
                  </div>
                </CardHeader>
                <CardContent>
                  {isLoading ? (
                    <div className="text-center py-8">
                      <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" />
                      <p className="text-muted-foreground">Initializing payment...</p>
                    </div>
                  ) : clientSecret ? (
                    <Elements stripe={stripePromise} options={{ clientSecret }}>
                      <SubscribeForm />
                    </Elements>
                  ) : (
                    <div className="text-center py-8">
                      <p className="text-muted-foreground">Failed to initialize payment. Please try again.</p>
                      <Button 
                        onClick={() => window.location.reload()} 
                        className="mt-4"
                        data-testid="button-retry-payment"
                      >
                        Retry
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Benefits Reminder */}
              <Card className="glass-card bg-accent/10 backdrop-blur-sm border border-accent/20">
                <CardContent className="p-6">
                  <div className="flex items-start space-x-3">
                    <Zap className="h-6 w-6 text-accent flex-shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-semibold text-accent mb-2">What You Get</h3>
                      <ul className="text-sm text-muted-foreground space-y-1">
                        <li>• Immediate voting rights on all active proposals</li>
                        <li>• Access to exclusive community discussions</li>
                        <li>• Transparent view of how your contributions are used</li>
                        <li>• Help shape the future of the platform</li>
                      </ul>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
