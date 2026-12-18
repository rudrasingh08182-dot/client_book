import { adminSupabase } from "./adminSupabase";

const RAW_API: string = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
// accept both "https://host" and "https://host/api/v1"
const API = RAW_API.replace(/\/+$/, "").replace(/\/api\/v1$/, "") + "/api/v1";

export interface AdminIdentity {
  username: string;
}

export interface AdminOverview {
  total_executives: number;
  total_leads: number;
  active_leads: number;
  archived_leads: number;
  interested_leads: number;
  followups_pending: number;
  followups_overdue: number;
  total_imports: number;
}

export interface ExecutiveStats {
  exec_id: string;
  email: string | null;
  full_name: string | null;
  joined_at: string;
  total_leads: number;
  active_leads: number;
  archived_leads: number;
  interested_leads: number;
  converted_leads: number;
  followups_pending: number;
  imports_count: number;
  last_activity_at: string | null;
}

export interface ImportRow {
  id: string;
  user_id: string;
  file_name: string;
  total_rows: number;
  imported_rows: number;
  duplicate_rows: number;
  invalid_rows: number;
  status: string;
  created_at: string;
}

export interface ActivityRow {
  id: string;
  lead_title: string | null;
  owner_id: string;
  activity_type: string;
  description: string;
  created_at: string;
}

function client() {
  if (!adminSupabase) throw new Error("Supabase is not configured.");
  return adminSupabase;
}

async function accessToken(): Promise<string | null> {
  const { data } = await client().auth.getSession();
  return data.session?.access_token ?? null;
}

export const adminService = {
  /** Server verifies username+password and the admin allowlist. */
  async login(username: string, password: string): Promise<AdminIdentity> {
    let res: Response;
    try {
      res = await fetch(`${API}/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
    } catch {
      throw new Error("Cannot reach the server. Please try again.");
    }

    if (!res.ok) {
      let detail = "Invalid username or password";
      try {
        const body = await res.json();
        if (typeof body?.detail === "string") detail = body.detail;
      } catch {
        /* keep generic message */
      }
      throw new Error(detail);
    }

    const session = await res.json();
    const { error } = await client().auth.setSession({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    });
    if (error) throw new Error("Could not start the admin session.");

    // Re-verify on the server with the stored token before trusting the UI.
    const me = await adminService.me();
    if (!me) {
      await client().auth.signOut();
      throw new Error("Invalid username or password");
    }
    return me;
  },

  /** Returns null unless the backend confirms this session belongs to an admin. */
  async me(): Promise<AdminIdentity | null> {
    const token = await accessToken();
    if (!token) return null;
    try {
      const res = await fetch(`${API}/admin/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return null;
      const body = await res.json();
      return body?.is_admin ? { username: body.username } : null;
    } catch {
      return null;
    }
  },

  async logout() {
    if (adminSupabase) await adminSupabase.auth.signOut();
  },

  async overview(): Promise<AdminOverview> {
    const { data, error } = await client().rpc("admin_overview");
    if (error) throw new Error(error.message);
    return data as AdminOverview;
  },

  async executives(): Promise<ExecutiveStats[]> {
    const { data, error } = await client().rpc("admin_executive_stats");
    if (error) throw new Error(error.message);
    return (data ?? []) as ExecutiveStats[];
  },

  async recentImports(limit = 8): Promise<ImportRow[]> {
    const { data, error } = await client()
      .from("lead_imports")
      .select("id,user_id,file_name,total_rows,imported_rows,duplicate_rows,invalid_rows,status,created_at")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message);
    return (data ?? []) as ImportRow[];
  },

  async recentActivities(limit = 15): Promise<ActivityRow[]> {
    const { data, error } = await client()
      .from("lead_activities")
      .select("id,lead_title,owner_id,activity_type,description,created_at")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message);
    return (data ?? []) as ActivityRow[];
  },
};
