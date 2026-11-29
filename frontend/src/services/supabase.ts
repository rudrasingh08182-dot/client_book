
import { createClient } from "@supabase/supabase-js";

const supabaseUrl: string | undefined =
  import.meta.env.VITE_SUPABASE_URL;

const supabaseKey: string | undefined =
  import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured =
  Boolean(supabaseUrl && supabaseKey);

export const supabase =
  supabaseUrl && supabaseKey
    ? createClient(supabaseUrl, supabaseKey)
    : null;
