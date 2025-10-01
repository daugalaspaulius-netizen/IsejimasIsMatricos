import { createClient } from '@supabase/supabase-js';

// Supabase client setup
export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "";
export const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

export const supabase = createClient(supabaseUrl, supabaseKey);

// Auth helper functions for the frontend
export const authHelpers = {
  getToken: () => {
    return localStorage.getItem("auth_token");
  },
  
  setToken: (token: string) => {
    localStorage.setItem("auth_token", token);
  },
  
  removeToken: () => {
    localStorage.removeItem("auth_token");
  },
  
  isAuthenticated: () => {
    return !!localStorage.getItem("auth_token");
  }
};
