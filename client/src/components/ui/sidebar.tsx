import { Link, useLocation } from "wouter";
import { Progress } from "./progress";
import { Button } from "./button";
import { useAuth } from "@/lib/auth";
import { 
  Home, 
  GraduationCap, 
  Vote, 
  PieChart, 
  Users, 
  Settings,
  Crown,
  Shield,
  BarChart3,
  UserCircle
} from "lucide-react";
import { useLanguage } from "@/lib/languageContext";

export function Sidebar() {
  const [location] = useLocation();
  const { user, profile } = useAuth();
  const { t } = useLanguage();

  if (!user || !profile) return null;

  const navigation = [
    { name: t('nav.dashboard'), href: "/", icon: Home },
    { name: t('nav.learn'), href: "/module/intro", icon: GraduationCap },
    { name: t('nav.vote'), href: "/vote", icon: Vote, badge: 3 },
    { name: t('nav.treasury'), href: "/treasury", icon: PieChart },
    { name: t('nav.community'), href: "/community", icon: Users },
    { name: t('nav.account'), href: "/account", icon: UserCircle },
    { name: t('nav.settings'), href: "/settings", icon: Settings },
  ];

  const adminNavigation = [
    { name: t('sidebar.adminPanel'), href: "/admin", icon: Crown },
    { name: t('sidebar.employeeKpis'), href: "/admin/kpi", icon: BarChart3 },
    { name: t('nav.moderation'), href: "/moderation", icon: Shield },
  ];

  const isAdmin = profile.role === 'admin';

  const currentPoints = (profile as any).points || 0;
  const currentLevel = (profile as any).level || 1;
  const progressToNextLevel = ((currentPoints % 100) / 100) * 100;
  const pointsNeeded = 100 - (currentPoints % 100);

  return (
    <aside className="fixed left-0 top-16 h-full w-64 bg-card border-r border-border z-40 transform transition-transform duration-300 ease-in-out -translate-x-full md:translate-x-0" data-testid="sidebar">
      <div className="p-6 space-y-6">
        {/* User Profile Section */}
        <div className="glass-card p-4 rounded-lg bg-card/50 backdrop-blur-sm border border-border/50">
          <div className="flex items-center space-x-3 mb-3">
            <div className="w-12 h-12 bg-primary rounded-full flex items-center justify-center">
              <span className="text-lg font-bold text-primary-foreground">
                {user.username?.substring(0, 2).toUpperCase() || "U"}
              </span>
            </div>
            <div>
              <h3 className="font-semibold" data-testid="text-username">{profile.displayName || user.username}</h3>
              <div className="flex items-center space-x-1">
                <p className="text-sm text-muted-foreground">{t('sidebar.matrixEscapee')}</p>
                {(profile as any).role === 'admin' && (
                  <Shield className="h-3 w-3 text-accent" />
                )}
              </div>
            </div>
          </div>
          
          {/* Progress to Next Level */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>{t('sidebar.progressToLevel', { level: currentLevel + 1 })}</span>
              <span className="text-accent">{Math.round(progressToNextLevel)}%</span>
            </div>
            <Progress value={progressToNextLevel} className="h-2" />
            <p className="text-xs text-muted-foreground">{t('sidebar.pointsNeeded', { points: pointsNeeded })}</p>
          </div>
        </div>

        {/* Navigation Menu */}
        <nav className="space-y-2">
          {navigation.map((item) => {
            const isActive = location === item.href;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center space-x-3 px-3 py-2 rounded-lg transition-colors group ${
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "hover:bg-secondary text-muted-foreground hover:text-foreground"
                }`}
                data-testid={`link-sidebar-${item.name.toLowerCase()}`}
              >
                <item.icon className="h-5 w-5" />
                <span>{item.name}</span>
                {item.badge && (
                  <span className="ml-auto bg-destructive text-destructive-foreground text-xs px-2 py-0.5 rounded-full" data-testid={`badge-${item.name.toLowerCase()}`}>
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Admin Navigation */}
        {isAdmin && (
          <div className="space-y-2 pt-4 border-t border-border">
            <h3 className="px-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {t('sidebar.admin')}
            </h3>
            <nav className="space-y-2">
              {adminNavigation.map((item) => {
                const isActive = location === item.href;
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={`flex items-center space-x-3 px-3 py-2 rounded-lg transition-colors group ${
                      isActive
                        ? "bg-primary/10 text-primary"
                        : "hover:bg-secondary text-muted-foreground hover:text-foreground"
                    }`}
                    data-testid={`link-sidebar-${item.name.toLowerCase()}`}
                  >
                    <item.icon className="h-5 w-5" />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        )}

        {/* Subscription Status */}
        <div className="glass-card p-4 rounded-lg bg-card/50 backdrop-blur-sm border border-border/50">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">{t('sidebar.subscription')}</span>
            <span className={`text-xs px-2 py-1 rounded-full ${
              (profile as any).subscriptionActive 
                ? "bg-primary text-primary-foreground" 
                : "bg-muted text-muted-foreground"
            }`} data-testid="status-subscription">
              {(profile as any).subscriptionActive ? t('subscription.active').toUpperCase() : t('subscription.inactive').toUpperCase()}
            </span>
          </div>
          {(profile as any).subscriptionActive ? (
            <>
              <p className="text-xs text-muted-foreground mb-3">
                {t('subscription.premium')} - €{(profile as any).subscriptionAmount || "5"}/{t('subscription.perMonth')}
              </p>
              <Button variant="secondary" size="sm" className="w-full" data-testid="button-manage-subscription">
                {t('sidebar.managePlan')}
              </Button>
            </>
          ) : (
            <>
              <p className="text-xs text-muted-foreground mb-3">
                {t('sidebar.subscribeToUnlock')}
              </p>
              <Link href="/subscribe">
                <Button size="sm" className="w-full" data-testid="button-subscribe">
                  {t('sidebar.subscribe')}
                </Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
