"use client";

import React, {
  createContext,
  useContext,
  useState,
  ReactNode,
  useEffect,
} from "react";
import Cookies from "js-cookie";
import { authApi } from "@/lib/api";
import { User } from "@/types";
import { clearCatalog } from "@/lib/offline/catalog";
import { clearIdentity } from "@/lib/offline/identity";
import { clearQueryCache } from "@/lib/offline/queryCache";

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (businessName: string, name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const COOKIE_OPTIONS: Cookies.CookieAttributes = {
  expires: 7,
  sameSite: "strict",
  secure: typeof window !== "undefined" && window.location.protocol === "https:",
};

const USER_KEY = "sf_user";
const rememberUser = (u: User) => localStorage.setItem(USER_KEY, JSON.stringify(u));
const savedUser = (): User | null => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
};

/** Signing out removes the saved copies of customers, balances and products from this device. Unsent work stays, tied to its business. */
async function forgetDevice() {
  localStorage.removeItem(USER_KEY);
  clearIdentity();
  await Promise.allSettled([clearCatalog(), clearQueryCache()]);
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Fetch current user on mount
  useEffect(() => {
    const loadUser = async () => {
      const token = Cookies.get("token");

      if (!token) {
        setIsLoading(false);
        return;
      }

      try {
        const response = await authApi.getCurrentUser();
        setUser(response.data.user);
        rememberUser(response.data.user);
      } catch (error) {
        const status = (error as { response?: { status?: number } })?.response?.status;
        if (status !== 401) {
          // No signal, a busy server (429) or a hiccup (5xx) is not the same as signed out: carry on with who was here last
          const saved = savedUser();
          if (saved) setUser(saved);
        } else {
          console.error("Failed to fetch user:", error);
          Cookies.remove("token");
          Cookies.remove("refreshToken");
        }
      } finally {
        setIsLoading(false);
      }
    };

    loadUser();
  }, []);

  // Listen for 401 unauthorized events from the API client
  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      void forgetDevice();
    };

    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, []);

  const login = async (email: string, password: string) => {
    const response = await authApi.login(email, password);

    // Store tokens in cookies
    Cookies.set("token", response.data.token, COOKIE_OPTIONS);
    Cookies.set("refreshToken", response.data.refreshToken, COOKIE_OPTIONS);

    // Set user state
    setUser(response.data.user);
    rememberUser(response.data.user);
  };

  const register = async (businessName: string, name: string, email: string, password: string) => {
    // Opens a new business account; the server makes this person its OWNER.
    const response = await authApi.signup(businessName, name, email, password);

    // Store tokens in cookies
    Cookies.set("token", response.data.token, COOKIE_OPTIONS);
    Cookies.set("refreshToken", response.data.refreshToken, COOKIE_OPTIONS);

    // Set user state
    setUser(response.data.user);
  };

  const logout = async () => {
    const refreshToken = Cookies.get("refreshToken");

    try {
      if (refreshToken) {
        await authApi.logout(refreshToken);
      }
    } catch (error) {
      console.error("Logout failed:", error);
    } finally {
      // Clear cookies and user state
      Cookies.remove("token");
      Cookies.remove("refreshToken");
      setUser(null);
      await forgetDevice();
    }
  };

  const refreshUser = async () => {
    try {
      const response = await authApi.getCurrentUser();
      setUser(response.data.user);
    } catch (error) {
      console.error("Failed to refresh user:", error);
    }
  };

  const value = {
    user,
    isLoading,
    isAuthenticated: !!user,
    login,
    register,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
