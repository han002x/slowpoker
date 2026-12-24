import { createClient } from "@supabase/supabase-js"

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabase = url && key ? createClient(url, key) : null

export function requireSupabase() {
  if (!supabase) throw new Error("Configure the Supabase URL and publishable key to connect the app.")
  return supabase
}
