import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "./button";
import { useAuth } from "@/lib/auth";
import { Menu, X, Unlock, Coins, Trophy, Shield, Languages } from "lucide-react";
import { useLanguage } from "@/lib/languageContext";

export function Navbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [location] = useLocation();
  const { user, profile, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  
  const toggleLanguage = () => {
    const newLang = language === 'en' ? 'lt' : 'en';
    setLanguage(newLang);
  };
  
  const userRole = (profile as any)?.role || 'user';
  const isModerator = ['moderator', 'admin'].includes(userRole) || profile?.isEmployee;

  const navigation = [
    { name: t('nav.home'), href: "/" },
    { name: t('nav.community'), href: "/community" },
    { name: t('nav.vote'), href: "/vote" },
    { name: t('nav.treasury'), href: "/treasury" },
  ];
  
  if (isModerator) {
    navigation.push({ name: t('nav.moderation'), href: "/moderation" });
  }

  const mobileNavigation = [
    ...navigation,
    { name: t('nav.account'), href: "/account" },
    { name: t('nav.settings'), href: "/settings" },
  ];

  if (!user) {
    return (
      <nav className="fixed top-0 left-0 right-0 z-50 bg-card/80 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link href="/" className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <Unlock className="h-4 w-4 text-primary-foreground" />
              </div>
              <span className="text-xl font-bold">{t('app.nameShort')}</span>
            </Link>
            
            <div className="flex items-center space-x-4">
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={toggleLanguage}
                className="flex items-center space-x-1"
                data-testid="button-language-toggle-guest"
              >
                <Languages className="h-4 w-4" />
                <span className="text-sm font-medium">{language.toUpperCase()}</span>
              </Button>
              <Link href="/auth">
                <Button variant="outline" size="sm">
                  {t('nav.signIn')}
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>
    );
  }

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-card/80 backdrop-blur-md border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-4">
            <Button
              variant="ghost"
              size="sm"
              className="md:hidden"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              data-testid="button-mobile-menu"
            >
              {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
            
            <Link href="/" className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <Unlock className="h-4 w-4 text-primary-foreground" />
              </div>
              <span className="text-xl font-bold">{t('app.nameShort')}</span>
            </Link>
          </div>
          
          <div className="hidden md:flex items-center space-x-6">
            {navigation.map((item) => (
              <Link
                key={item.name}
                href={item.href}
                className={`text-sm transition-colors ${
                  location === item.href
                    ? "text-primary font-medium"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                data-testid={`link-nav-${item.name.toLowerCase()}`}
              >
                {item.name}
              </Link>
            ))}
          </div>

          <div className="flex items-center space-x-4">
            {profile && (
              <>
                <div className="hidden sm:flex items-center space-x-2 bg-secondary px-3 py-1 rounded-full" data-testid="display-points">
                  <Coins className="h-4 w-4 text-accent" />
                  <span className="text-sm font-medium">{((profile as any).points || 0).toLocaleString()}</span>
                </div>
                
                <div className="bg-gradient-to-r from-primary to-accent px-3 py-1 rounded-full text-xs font-bold text-primary-foreground" data-testid="display-level">
                  LVL {(profile as any).level || 1}
                </div>
              </>
            )}
            
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={toggleLanguage}
              className="flex items-center space-x-1"
              data-testid="button-language-toggle-auth"
            >
              <Languages className="h-4 w-4" />
              <span className="text-sm font-medium">{language.toUpperCase()}</span>
            </Button>
            
            <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
              <span className="text-xs font-bold text-primary-foreground">
                {user.username?.substring(0, 2).toUpperCase() || "U"}
              </span>
            </div>
            
            <Button variant="ghost" size="sm" onClick={logout} data-testid="button-logout">
              {t('nav.logout')}
            </Button>
          </div>
        </div>

        {/* Mobile menu */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-border">
            <div className="px-2 pt-2 pb-3 space-y-1">
              {mobileNavigation.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`block px-3 py-2 rounded-md text-base transition-colors ${
                    location === item.href
                      ? "text-primary bg-primary/10 font-medium"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                  }`}
                  onClick={() => setIsMobileMenuOpen(false)}
                  data-testid={`link-mobile-${item.name.toLowerCase()}`}
                >
                  {item.name}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}
