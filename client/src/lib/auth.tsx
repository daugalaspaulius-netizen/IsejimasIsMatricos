import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { authHelpers } from "./supabase";

interface User {
  id: string;
  email: string;
  username: string;
}

interface Profile {
  id: string;
  userId: string;
  displayName?: string;
  avatarUrl?: string;
  points?: number;
  level?: number;
  subscriptionActive?: boolean;
  subscriptionPlan?: number;
  role?: string;
  referralCode?: string;
  totalPoints?: number;
  currentLevel?: number;
  isEmployee?: boolean;
  subscriptionStatus?: string;
  subscriptionAmount?: string;
}

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, username: string, password: string) => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = async () => {
    if (!authHelpers.isAuthenticated()) return;
    
    try {
      const response = await fetch("/api/profile", {
        headers: {
          "Authorization": `Bearer ${authHelpers.getToken()}`
        }
      });
      
      if (response.ok) {
        const profileData = await response.json();
        setProfile(profileData);
      }
    } catch (error) {
      console.error("Failed to refresh profile:", error);
    }
  };

  const processReferralIfNeeded = async () => {
    const pendingCode = localStorage.getItem('pendingReferralCode');
    if (!pendingCode) return;

    try {
      const response = await fetch("/api/referrals/process", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${authHelpers.getToken()}`
        },
        body: JSON.stringify({ referralCode: pendingCode })
      });

      if (response.ok) {
        localStorage.removeItem('pendingReferralCode');
      }
    } catch (error) {
      console.error("Failed to process referral:", error);
    }
  };

  useEffect(() => {
    const initAuth = async () => {
      if (authHelpers.isAuthenticated()) {
        try {
          await refreshProfile();
          
          const response = await fetch("/api/auth/me", {
            headers: {
              "Authorization": `Bearer ${authHelpers.getToken()}`
            }
          });
          
          if (response.ok) {
            const userData = await response.json();
            setUser(userData);
          } else {
            authHelpers.removeToken();
          }
        } catch (error) {
          authHelpers.removeToken();
        }
      }
      setLoading(false);
    };

    initAuth();
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Login failed");
      }

      const { user, token } = await response.json();
      authHelpers.setToken(token);
      setUser(user);
      await refreshProfile();
      await processReferralIfNeeded();
    } catch (error) {
      throw error;
    }
  };

  const signup = async (email: string, username: string, password: string) => {
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, username, password })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Signup failed");
      }

      const { user, token } = await response.json();
      authHelpers.setToken(token);
      setUser(user);
      await refreshProfile();
      await processReferralIfNeeded();
    } catch (error) {
      throw error;
    }
  };

  const logout = () => {
    authHelpers.removeToken();
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider value={{
      user,
      profile,
      loading,
      login,
      signup,
      logout,
      refreshProfile
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
