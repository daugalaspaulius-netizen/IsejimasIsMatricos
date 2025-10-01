import { useEffect } from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/lib/auth";
import { LanguageProvider } from "@/lib/languageContext";
import { Navbar } from "@/components/ui/navbar";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import Auth from "@/pages/auth";
import ForgotPassword from "@/pages/auth/forgot";
import ResetPassword from "@/pages/auth/reset";
import IntroModule from "@/pages/module/intro";
import Vote from "@/pages/vote";
import Treasury from "@/pages/treasury";
import Subscribe from "@/pages/subscribe";
import Admin from "@/pages/admin";
import AdminKpi from "@/pages/admin/kpi";
import AdminContent from "@/pages/admin/content";
import Profile from "@/pages/profile";
import Account from "@/pages/Account";
import Moderation from "@/pages/moderation";
import Community from "@/pages/Community";
import Settings from "@/pages/Settings";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/auth" component={Auth} />
      <Route path="/auth/forgot" component={ForgotPassword} />
      <Route path="/auth/reset" component={ResetPassword} />
      <Route path="/module/intro" component={IntroModule} />
      <Route path="/vote" component={Vote} />
      <Route path="/treasury" component={Treasury} />
      <Route path="/subscribe" component={Subscribe} />
      <Route path="/admin/kpi" component={AdminKpi} />
      <Route path="/admin/content" component={AdminContent} />
      <Route path="/admin" component={Admin} />
      <Route path="/profile" component={Profile} />
      <Route path="/account" component={Account} />
      <Route path="/moderation" component={Moderation} />
      <Route path="/community" component={Community} />
      <Route path="/settings" component={Settings} />
      {/* Fallback to 404 */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const refCode = urlParams.get('ref');
    
    if (refCode) {
      localStorage.setItem('pendingReferralCode', refCode);
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <LanguageProvider>
          <AuthProvider>
            <div className="min-h-screen bg-background text-foreground">
              <Navbar />
              <Toaster />
              <Router />
            </div>
          </AuthProvider>
        </LanguageProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
