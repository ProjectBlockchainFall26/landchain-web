// Where the app's backend lives, and which chain that backend talks to.
//
// Build-time settings (.env.local / .env.production, all public: they end up in the browser bundle):
//   VITE_API_URL                     LandChain Django API, e.g. http://127.0.0.1:8000 (no /api/v1)
//   VITE_SUPABASE_URL                Supabase project URL (sign-in). Empty = local dev login (X-Dev-User)
//   VITE_SUPABASE_PUBLISHABLE_KEY    Supabase publishable (anon) key
//
// Everything about the chain (id, name, explorer, contract addresses, features) comes from the backend's
// GET /config at start-up (spec 9.1), so the frontend no longer ships ABIs or addresses and never talks
// to an RPC node itself. The values below are the defaults until /config answers.
const env = import.meta.env;

// Local development defaults to the runserver address; a production build must name its backend.
export const API_URL: string = String(env["VITE_API_URL"] || (env.DEV ? "http://127.0.0.1:8000" : "")).replace(/\/+$/, "");
export const SUPABASE_URL: string = String(env["VITE_SUPABASE_URL"] ?? "");
export const SUPABASE_KEY: string = String(env["VITE_SUPABASE_PUBLISHABLE_KEY"] ?? env["VITE_SUPABASE_ANON_KEY"] ?? "");

export type ContractName = "LandAccessControl" | "IdentityRegistry" | "TitleRegistry" | "FeeLedger";

/** GET /config (spec 9.1). */
export interface ServerConfig {
  chain_id: number;
  chain_name: string;
  is_local: boolean;
  rpc_url_public: string | null;
  explorer: string | null;
  contracts: Record<ContractName, string>;
  deployment: { network: string; start_block: number; deployed_at: string } | null;
  features: { dev_unlocked_signing: boolean; demo_accounts: boolean; sms_relay: boolean };
}

// Live bindings: modules that import these see the values from /config once applyConfig() has run.
export let CHAIN_ID = 0;
export let IS_LOCAL = false;
export let chainName = "LandChain";
export let EXPLORER: string | null = null;
export let RPC_URL_PUBLIC: string | null = null;
export let serverConfig: ServerConfig | null = null;

export function applyConfig(c: ServerConfig) {
  serverConfig = c;
  CHAIN_ID = c.chain_id;
  IS_LOCAL = c.is_local;
  chainName = c.chain_name;
  EXPLORER = c.explorer;
  RPC_URL_PUBLIC = c.rpc_url_public;
}

/** Coordinates are integer micro-degrees on chain (Solidity has no decimals). */
export const toMicro = (deg: number) => Math.round(deg * 1e6);
export const fromMicro = (v: bigint | string | number) => Number(v) / 1e6;
