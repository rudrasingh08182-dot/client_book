import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  supabase,
  isSupabaseConfigured,
} from "../services/supabase";

interface User {
  id: string;
  email: string;
  token?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(
  undefined
);

const DEMO_SESSION_KEY = "clientdesk_demo_session";

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isSupabaseConfigured && supabase) {
      supabase.auth.getSession().then(({ data }) => {
        const session = data.session;

        setUser(
          session?.user
            ? {
                id: session.user.id,
                email: session.user.email ?? "",
                token: session.access_token,
              }
            : null
        );

        setLoading(false);
      });

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        setUser(
          session?.user
            ? {
                id: session.user.id,
                email: session.user.email ?? "",
                token: session?.access_token,
              }
            : null
        );
      });

      return () => subscription.unsubscribe();
    }

    const saved = localStorage.getItem(DEMO_SESSION_KEY);

    if (saved) {
      try {
        setUser(JSON.parse(saved));
      } catch {
        localStorage.removeItem(DEMO_SESSION_KEY);
      }
    }

    setLoading(false);
  }, []);

  async function login(email: string, password: string) {
    if (!email || !password) {
      throw new Error("Email and password are required.");
    }

    const cleanEmail = email.trim().toLowerCase();

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) {
        throw error;
      }

      if (data.session?.user) {
        setUser({
          id: data.session.user.id,
          email: data.session.user.email ?? cleanEmail,
          token: data.session.access_token,
        });
      }
      return;
    }

    // Demo / offline fallback
    const demoUser = {
      id: "demo-" + cleanEmail,
      email: cleanEmail,
      token: "demo-token-" + cleanEmail,
    };

    setUser(demoUser);

    localStorage.setItem(
      DEMO_SESSION_KEY,
      JSON.stringify(demoUser)
    );
  }

  async function signup(email: string, password: string) {
    if (password.length < 6) {
      throw new Error("Password must be at least 6 characters.");
    }

    const cleanEmail = email.trim().toLowerCase();

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
      });

      if (error) {
        // If user already exists in Supabase, sign them in directly with password
        if (error.message.toLowerCase().includes("already registered") || error.message.toLowerCase().includes("already exists")) {
          const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password,
          });

          if (!signInErr && signInData.session?.user) {
            setUser({
              id: signInData.session.user.id,
              email: signInData.session.user.email ?? cleanEmail,
              token: signInData.session.access_token,
            });
            return;
          }
        }
        throw error;
      }

      // If session is returned immediately (when confirm email is disabled)
      if (data.session?.user) {
        setUser({
          id: data.session.user.id,
          email: data.session.user.email ?? cleanEmail,
          token: data.session.access_token,
        });
        return;
      }

      // Attempt immediate login with the credentials
      const { data: loginData } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (loginData?.session?.user) {
        setUser({
          id: loginData.session.user.id,
          email: loginData.session.user.email ?? cleanEmail,
          token: loginData.session.access_token,
        });
        return;
      }

      return;
    }

    const demoUser = {
      id: "demo-" + cleanEmail,
      email: cleanEmail,
      token: "demo-token-" + cleanEmail,
    };

    setUser(demoUser);

    localStorage.setItem(
      DEMO_SESSION_KEY,
      JSON.stringify(demoUser)
    );
  }

  async function logout() {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }

    setUser(null);
    localStorage.removeItem(DEMO_SESSION_KEY);
  }

  async function resetPassword(email: string) {
    if (!email) {
      throw new Error("Please enter your email address.");
    }

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        {
          redirectTo: `${window.location.origin}/reset-password`,
        }
      );

      if (error) throw error;
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        signup,
        logout,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider"
    );
  }

  return context;
}
