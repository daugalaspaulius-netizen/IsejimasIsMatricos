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
  totalPoints: number;
  currentLevel: number;
  isEmployee: boolean;
  subscriptionStatus: string;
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

  useEffect(() => {
    const initAuth = async () => {
      if (authHelpers.isAuthenticated()) {
        // Mock user for development - in production this would validate the token
        setUser({
          id: "mock-user-id",
          email: "user@example.com",
          username: "testuser"
        });
        await refreshProfile();
      }
      setLoading(false);
    };

    initAuth();
  }, []);

  const login = async (email: string, password: string) => {
    try {
      // Mock login - in production this would use Supabase Auth
      const mockToken = "mock-jwt-token";
      authHelpers.setToken(mockToken);
      
      setUser({
        id: "mock-user-id",
        email,
        username: email.split("@")[0]
      });
      
      await refreshProfile();
    } catch (error) {
      throw new Error("Login failed");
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
        throw new Error("Signup failed");
      }

      const { user } = await response.json();
      const mockToken = "mock-jwt-token";
      authHelpers.setToken(mockToken);
      
      setUser(user);
      await refreshProfile();
    } catch (error) {
      throw new Error("Signup failed");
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
