import { createClient } from "@supabase/supabase-js";

const supabaseUrl: string | undefined = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey: string | undefined = import.meta.env.VITE_SUPABASE_ANON_KEY;

/**
 * Separate Supabase client for the Admin area.
 * - own storage key => the executive session/login is never touched
 * - sessionStorage  => closing the browser/tab ends the admin session
 * Only the public anon key is used here; admin power comes from RLS
 * (public.is_admin()) and server-side checks, never from this file.
 */
export const adminSupabase =
  supabaseUrl && supabaseKey
    ? createClient(supabaseUrl, supabaseKey, {
        auth: {
          storageKey: "workbase-admin-auth",
          storage: typeof window !== "undefined" ? window.sessionStorage : undefined,
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
        },
      })
    : null;
