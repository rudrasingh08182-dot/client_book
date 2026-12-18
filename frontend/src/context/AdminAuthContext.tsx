import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { adminSupabase } from "../services/adminSupabase";
import { adminService, type AdminIdentity } from "../services/adminService";

const IDLE_LIMIT_MS = 30 * 60 * 1000; // auto sign-out after 30 min of inactivity

interface AdminAuthContextType {
  admin: AdminIdentity | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextType | undefined>(undefined);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AdminIdentity | null>(null);
  const [loading, setLoading] = useState(true);
  const idleTimer = useRef<number | null>(null);

  // Restore session: the SERVER decides whether this is an admin.
  useEffect(() => {
    let cancelled = false;

    adminService.me().then(async (me) => {
      if (cancelled) return;
      if (!me && adminSupabase) await adminSupabase.auth.signOut();
      setAdmin(me);
      setLoading(false);
    });

    const sub = adminSupabase?.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") setAdmin(null);
    });

    return () => {
      cancelled = true;
      sub?.data.subscription.unsubscribe();
    };
  }, []);

  const logout = useCallback(async () => {
    await adminService.logout();
    setAdmin(null);
  }, []);

  // Idle timeout while an admin is signed in.
  useEffect(() => {
    if (!admin) return;

    const reset = () => {
      if (idleTimer.current) window.clearTimeout(idleTimer.current);
      idleTimer.current = window.setTimeout(() => {
        void logout();
      }, IDLE_LIMIT_MS);
    };

    const events = ["mousemove", "keydown", "click", "touchstart", "scroll"] as const;
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();

    return () => {
      events.forEach((e) => window.removeEventListener(e, reset));
      if (idleTimer.current) window.clearTimeout(idleTimer.current);
    };
  }, [admin, logout]);

  async function login(username: string, password: string) {
    const me = await adminService.login(username, password);
    setAdmin(me);
  }

  return (
    <AdminAuthContext.Provider value={{ admin, loading, login, logout }}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error("useAdminAuth must be used inside AdminAuthProvider");
  return ctx;
}
