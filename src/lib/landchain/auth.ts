// Who is signed in (spec 5). Supabase Auth owns accounts, passwords and sessions; Django checks the access
// token on every request. When the build has no Supabase project (VITE_SUPABASE_URL empty) the app uses the
// backend's local dev login instead: the `X-Dev-User: <email>` header, accepted only when the backend runs
// with DEBUG and DEV_AUTH (spec 5.3, landchain/accounts/auth.py).
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "./chain/config";

export const SUPABASE_ENABLED = !!(SUPABASE_URL && SUPABASE_KEY);

let client: SupabaseClient | null = null;
function supabase(): SupabaseClient | null {
  if (!SUPABASE_ENABLED || typeof window === "undefined") return null;
  client ??= createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
  return client;
}

const DEV_KEY = "landchain-dev-user";
let devUser: string | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

/** Call once in the browser. Restores the previous session and reports later changes (refresh, sign-out). */
export function initAuth(onChange: () => void) {
  listeners.add(onChange);
  try { devUser = localStorage.getItem(DEV_KEY); } catch { /* private mode */ }
  supabase()?.auth.onAuthStateChange(() => changed());
}

export async function isSignedIn(): Promise<boolean> {
  if (devUser) return true;
  const s = supabase();
  return !!(s && (await s.auth.getSession()).data.session);
}

/** Headers that identify the caller to the API. Empty for a public visitor. */
export async function authHeaders(): Promise<Record<string, string>> {
  if (devUser) return { "X-Dev-User": devUser };
  const s = supabase();
  const token = s ? (await s.auth.getSession()).data.session?.access_token : undefined;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function signInWithPassword(email: string, password: string) {
  const s = supabase();
  if (!s) throw new Error("Sign-in isn't configured for this build (no Supabase project).");
  const { error } = await s.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(error.message === "Invalid login credentials" ? "Wrong email or password" : error.message);
  setDevUser(null);
  changed();
}

export async function signUp(email: string, password: string, fullName: string) {
  const s = supabase();
  if (!s) throw new Error("Sign-up isn't configured for this build (no Supabase project).");
  const { data, error } = await s.auth.signUp({ email: email.trim(), password, options: { data: { full_name: fullName.trim() } } });
  if (error) throw new Error(error.message);
  changed();
  return { needsConfirmation: !data.session };
}

/** Local backend only (DEBUG + DEV_AUTH): act as this email without a password. */
export function signInDev(email: string) {
  setDevUser(email);
  changed();
}

export async function signOutEverywhere() {
  setDevUser(null);
  await supabase()?.auth.signOut();
  changed();
}

function setDevUser(email: string | null) {
  devUser = email;
  try { if (email) localStorage.setItem(DEV_KEY, email); else localStorage.removeItem(DEV_KEY); } catch { /* ignore */ }
}
