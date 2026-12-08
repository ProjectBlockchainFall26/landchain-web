// The one place the app talks to the LandChain backend (docs/api-spec.md in landchain-backend).
// Every contract read and write goes through these endpoints: the browser never calls a contract itself.
import { API_URL } from "./chain/config";
import { authHeaders } from "./auth";

/** The backend's error shape (spec 4 / 10.1). `message` is the sentence to show. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly revertReason: string | null = null,
    readonly fieldErrors: Record<string, string[]> | null = null,
  ) { super(message); }
}

interface Options {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  form?: FormData;
  /** One per button press: the backend replays the first answer instead of sending twice (spec 4). */
  idempotent?: boolean;
  query?: Record<string, string | number | boolean | undefined | null>;
}

export async function api<T>(path: string, o: Options = {}): Promise<T> {
  if (!API_URL) throw new ApiError("This build doesn't know where the LandChain backend is. Set VITE_API_URL and rebuild.", 0, "NO_BACKEND");
  const url = new URL(`${API_URL}/api/v1${path}`);
  for (const [k, v] of Object.entries(o.query ?? {})) if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  const headers: Record<string, string> = { Accept: "application/json", ...(await authHeaders()) };
  if (o.body !== undefined) headers["Content-Type"] = "application/json";
  if (o.idempotent) headers["Idempotency-Key"] = crypto.randomUUID();
  let res: Response;
  try {
    res = await fetch(url, {
      method: o.method ?? (o.body !== undefined || o.form ? "POST" : "GET"),
      headers,
      body: o.form ?? (o.body !== undefined ? JSON.stringify(o.body) : null),
    });
  } catch {
    throw new ApiError(`Can't reach the LandChain backend at ${API_URL}. Is it running?`, 0, "NETWORK");
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* non-JSON error page */ }
  if (!res.ok) {
    const e = (data as { error?: { code?: string; message?: string; revert_reason?: string | null; field_errors?: Record<string, string[]> | null } } | null)?.error;
    const fields = e?.field_errors ? Object.values(e.field_errors).flat().join(" ") : "";
    throw new ApiError(e?.revert_reason || e?.message || fields || `The backend answered ${res.status}`, res.status, e?.code ?? "HTTP_" + res.status,
      e?.revert_reason ?? null, e?.field_errors ?? null);
  }
  return data as T;
}

/** Follows `next` links (absolute URLs) until every page is read, up to `max` items. */
export async function all<T>(path: string, query: Options["query"] = {}, max = 1000): Promise<T[]> {
  const out: T[] = [];
  let page = 1;
  for (;;) {
    const r = await api<Page<T>>(path, { query: { ...query, page, page_size: 200 } });
    out.push(...r.results);
    if (!r.next || out.length >= max) return out;
    page += 1;
  }
}

// ---------- shapes (spec 8) ----------
export interface Page<T> { count: number; next: string | null; previous: string | null; results: T[] }
export interface PersonRef { public_id: string; name: string | null; kind: "citizen" | "officer"; label: string }

export interface ApiMe {
  user_id: string; email: string | null; phone: string | null; full_name: string;
  wallet_address: string | null; public_id: string | null;
  kind: "citizen" | "officer"; roles: string[];
  identity: { status: "none" | "pending" | "verified" | "rejected"; citizenship: "citizen" | "non-citizen" | null; card_hash: string | null; pending_intent: string | null };
  capabilities: Record<string, boolean>;
  counts: { unread_notifications: number; new_enquiries: number; parcels_owned: number; queue_items: number };
}

export interface ApiParcel {
  parcel_id: string; record_id: number; title_no: number | null; status: "pending" | "registered" | "transfer_pending" | "rejected";
  interest: string; holder: string; region: string; location: string; plan_number: string; gps_address: string | null;
  acres: string; acres_x100: number; owner: PersonRef | null; owners: PersonRef[];
  boundary: { pillars: [number, number][] };
  registered_at: string | null; updated_at: string | null;
  // detail only
  documents?: { doc_type: string; sha256: string; file_available: boolean; can_open: boolean }[];
  application?: { id: string; decision: string; applicant: PersonRef; created_at: string; decided_by: PersonRef | null; decided_at: string | null; reason: string | null } | null;
  open_transfer?: ApiTransfer | null;
  visibility?: "public" | "private";
  /** E10: the hash TitleRegistry keeps of the off-chain record, and whether the stored record still matches it. */
  record?: { hash: string | null; stored: boolean; matches: boolean };
}

export interface ApiApplication {
  id: string; app_id: number; parcel_id: string; record_id: number; applicant: PersonRef; created_at: string;
  decision: "waiting" | "approved" | "rejected" | "cancelled"; decided_by: PersonRef | null; decided_at: string | null; reason: string | null;
  fees_ready: boolean; missing_fees: string[];
}
export interface ApiTransfer {
  id: string; transfer_id: number; parcel_id: string; record_id: number; from: PersonRef; to: PersonRef;
  requested_at: string; decision: "waiting" | "approved" | "rejected" | "cancelled";
  decided_by: PersonRef | null; decided_at: string | null; reason: string | null; transfer_fee_recorded: boolean;
}
export interface ApiPayment {
  id: string; payment_id: number; parcel_id: string; kind: "Official search" | "Stamp duty" | "First registration" | "Transfer";
  amount_ghs: string; receipt_hash: string; receipt_no?: string | null; payer: PersonRef | null; recorded_by: PersonRef | null;
  transfer_id: string | null; at: string; block: number; tx_hash: string;
}
export interface ApiHistory { parcel_id: string; type: string; text: string; at: string; block: number; tx_hash: string }
export interface ApiActivity {
  tx_hash: string | null; contract: string; function: string; args_label: string; from: PersonRef | null;
  block: number | null; at: string; status: "Success" | "Reverted"; error: string | null;
}
export interface ApiNotification { id: string; kind: string; text: string; parcel_id: string | null; link: string | null; audience: string; at: string; read: boolean }
export interface ApiIdentity { public_id: string; name: string | null; address: string; status: string; citizenship: string; card_hash: string; submitted_at: string | null }
export interface ApiEnquiry { id: string; parcel_id: string; from_public_id: string; name: string; contact: string; message: string; status: "new" | "read" | "answered"; at: string }
export interface DemoAccount { name: string; email: string; kind: "citizen" | "officer"; roles: string[]; public_id: string | null; address: string | null; identity?: string; citizenship?: string }
export interface DemoAccounts { password_hint: string; accounts: DemoAccount[]; dev_header: string | null }

export interface ChainStatusOut { kind: "ok" | "error"; chain_id: number; name: string; head_block: number | null; indexed_block: number | null; lag_blocks: number | null; contracts_match: boolean; error: string | null }

export interface TxIntent {
  id: string; action: string; contract: string; function: string; args_label: string; signer: string;
  status: "awaiting_signature" | "queued" | "submitted" | "mined" | "confirmed" | "reverted" | "failed" | "expired";
  from: string | null; tx: Record<string, string> | null; tx_hash: string | null; block: number | null;
  revert_reason: string | null; error: string | null; result: Record<string, unknown> | null; success_message: string;
}

export const ms = (iso: string | null | undefined) => (iso ? Date.parse(iso) : 0);
