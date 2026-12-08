// Single LandChain service layer. Screens call these functions and read useChain()/useMe(); they never talk to
// the chain or the API directly. Since J4 every contract read and write goes through the LandChain backend
// (spec 16): reads come from its index of the contracts (chain/snapshot.ts); writes are transaction intents
// that the backend prepares and either signs itself (Lands Commission role wallets) or hands to the
// citizen's wallet to sign (chain/client.ts).
import { useSyncExternalStore } from "react";
import Web3 from "web3";
import { toast } from "sonner";
import * as E from "./engine";
import type { ChainState } from "./types";
import { API_URL, applyConfig, chainName, serverConfig, type ServerConfig } from "./chain/config";
import { chainCardHash, connectMetaMask, metaMaskAddress, sendPrepared, signMessage, walletErrorText } from "./chain/client";
import { loadChainState, meAccount, meId } from "./chain/snapshot";
import { api, ApiError, type ApiMe, type ChainStatusOut, type DemoAccount, type DemoAccounts, type TxIntent } from "./api";
import { initAuth, isSignedIn, signInDev, signInWithPassword, signOutEverywhere } from "./auth";
import type { Enquiry } from "./enquiries";
import type { FeeKind } from "./types";

export type ChainStatus =
  | { kind: "loading"; rpc: string; name: string }
  | { kind: "ok"; rpc: string; name: string; chainId: number; indexedBlock: number; headBlock: number }
  | { kind: "error"; rpc: string; name: string; error: string };

const PUBLIC = "public";
const emptyState = (): ChainState => ({
  block: 0, accounts: [{ id: PUBLIC, name: "Public visitor", kind: "public", roles: [], identity: "none" }],
  parcels: [], applications: [], transfers: [], payments: [], history: [], txs: [], notifications: [],
});
const initialStatus = (): ChainStatus => ({ kind: "loading", rpc: API_URL, name: "LandChain backend" });

let state: ChainState = emptyState();
let me: ApiMe | null = null;
let demo: DemoAccount[] = [];
let devHeader = false;
let enquiries: Enquiry[] = [];
let ready = false;
let status: ChainStatus = initialStatus();

type Snap = { state: ChainState; current: string; signedIn: boolean; ready: boolean; status: ChainStatus; me: ApiMe | null; demo: DemoAccount[]; devHeader: boolean; enquiries: Enquiry[] };
let serverSnap: Snap | null = null;
let snap: Snap | null = null;
const listeners = new Set<() => void>();
const current = () => (me ? meId(me) : PUBLIC);

function get() {
  snap ??= { state, current: current(), signedIn: !!me, ready, status, me, demo, devHeader, enquiries };
  return snap;
}
function emit() {
  snap = null;
  get();
  listeners.forEach((l) => l());
}

// ---------- loading and polling ----------
let loading: Promise<void> | null = null;
let lastIndexed = -1;
let lastWho = "";
let configLoaded = false;

async function refresh(force = false) {
  if (loading) { if (force) await loading; else return loading; }
  loading = (async () => {
    try {
      if (!configLoaded) {
        applyConfig(await api<ServerConfig>("/config"));
        configLoaded = true;
        if (serverConfig?.features.demo_accounts) {
          const d = await api<DemoAccounts>("/dev/demo-accounts").catch(() => null);
          demo = d?.accounts ?? [];
          devHeader = !!d?.dev_header;
        }
      }
      const cs = await api<ChainStatusOut>("/chain/status");
      if (cs.kind === "error") throw new Error(cs.error ?? "The backend can't reach the chain");
      me = (await isSignedIn()) ? await api<ApiMe>("/me").catch((e) => {
        if (e instanceof ApiError && e.status === 401) { void signOutEverywhere(); return null; }
        throw e;
      }) : null;
      const who = me ? `${me.user_id}:${me.wallet_address}:${me.identity.status}` : PUBLIC;
      const indexed = cs.indexed_block ?? 0;
      if (force || indexed !== lastIndexed || who !== lastWho || status.kind !== "ok") {
        const loaded = await loadChainState(me, demo, indexed);
        state = loaded.state;
        enquiries = loaded.enquiries;
        lastIndexed = indexed;
        lastWho = who;
      }
      status = { kind: "ok", rpc: API_URL, name: cs.name || chainName, chainId: cs.chain_id, indexedBlock: indexed, headBlock: cs.head_block ?? indexed };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      status = { kind: "error", rpc: API_URL, name: configLoaded ? chainName : "LandChain backend", error: msg };
    } finally {
      ready = true;
      loading = null;
      emit();
    }
  })();
  return loading;
}
export const reloadChain = () => refresh(true);

let started = false;
/** Call once on the client after hydration. */
export function hydrateFromStorage() {
  if (started) return;
  started = true;
  initAuth(() => void refresh(true));
  get();
  void refresh(true);
  setInterval(() => void refresh(), 3000); // picks up blocks the backend has indexed since
}

export function useChain() {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    get,
    () => (serverSnap ??= { state: emptyState(), current: PUBLIC, signedIn: false, ready: false, status: initialStatus(), me: null, demo: [], devHeader: false, enquiries: [] }),
  );
}
/** Current snapshot outside React (tests, scripts). */
export const chainSnapshot = () => get();
export function useMe() {
  const { state: s, current: c, me: m } = useChain();
  const acct = (m && E.account(s, c)) ?? (m ? meAccount(m) : E.account(s, PUBLIC)!);
  return { s, me: acct, id: acct.id, profile: m };
}

// ---------- signing in ----------
type ActResult = { ok: boolean; error?: string | undefined };

export async function signIn(email: string, password: string): Promise<ActResult> {
  try {
    await signInWithPassword(email, password);
    await refresh(true);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** One-click demo sign-in (local chain): dev header when the backend allows it, else the demo password. */
export async function signInDemo(a: DemoAccount, password?: string): Promise<ActResult> {
  if (devHeader) {
    signInDev(a.email);
    await refresh(true);
    return me ? { ok: true } : { ok: false, error: status.kind === "error" ? status.error : "Couldn't sign in" };
  }
  if (!password) return { ok: false, error: "Enter the demo password" };
  return signIn(a.email, password);
}

export async function signOut() {
  await signOutEverywhere();
  me = null;
  await refresh(true);
}

/** Connect MetaMask and link it to the signed-in account with Sign-In with Ethereum (spec 5.4). */
export async function connectWallet(): Promise<ActResult> {
  try {
    if (!me) throw new Error("Sign in first, then connect your wallet.");
    const address = await connectMetaMask(() => void refresh(true));
    if (me.wallet_address) {
      if (me.wallet_address.toLowerCase() !== address) throw new Error(`MetaMask is on ${address.slice(0, 8)}…, but your account is linked to ${me.wallet_address.slice(0, 8)}…. Switch accounts in MetaMask.`);
      toast.success("Wallet connected", { description: `${chainName} · ${me.public_id}` });
      return { ok: true };
    }
    const { message } = await api<{ message: string }>("/auth/wallet/nonce", { body: { address } });
    const signature = await signMessage(address, message);
    me = await api<ApiMe>("/auth/wallet/verify", { body: { message, signature } });
    await refresh(true);
    toast.success("Wallet linked to your account", { description: `${chainName} · ${me.public_id}` });
    return { ok: true };
  } catch (e) {
    const error = e instanceof ApiError ? e.message : walletErrorText(e);
    toast.error("Couldn't connect the wallet", { description: error });
    return { ok: false, error };
  }
}

/** keccak256 of a Ghana Card number. Only this hash is sent; the number never leaves the browser. */
export const hashCard = (card: string) => chainCardHash(card);
/** Names are off chain, in the backend's profile (PATCH /me). */
export async function setMyName(name: string) {
  if (!me || !name.trim()) return;
  me = await api<ApiMe>("/me", { method: "PATCH", body: { full_name: name.trim() } });
  await refresh(true);
}

// ---------- writes ----------
const DONE = new Set(["confirmed", "reverted", "failed", "expired"]);
const sleep = (n: number) => new Promise((r) => setTimeout(r, n));

/** Drives one transaction intent to the end (spec 16, runIntent), with the same toasts as before. */
async function runIntent(success: string, start: () => Promise<{ intent: TxIntent }>): Promise<ActResult> {
  const t = toast.loading(`Sending to ${chainName}…`);
  const fail = async (title: string, error: string): Promise<ActResult> => {
    toast.error(title, { id: t, description: error });
    await refresh(true);
    return { ok: false, error };
  };
  let it: TxIntent;
  try {
    it = (await start()).intent;
    if (it.status === "awaiting_signature") {
      const wallet = me?.wallet_address?.toLowerCase();
      if (wallet && metaMaskAddress() === wallet && it.tx) {
        try {
          const hash = await sendPrepared(it.tx);
          it = await api<TxIntent>(`/chain/intents/${it.id}/submitted`, { body: { tx_hash: hash } });
        } catch (e) {
          if (e instanceof ApiError) throw e;
          const o = (e ?? {}) as { code?: number; message?: string };
          await api(`/chain/intents/${it.id}/rejected-by-wallet`, { body: { code: o.code ?? 0, message: o.message ?? String(e) } }).catch(() => undefined);
          return fail("Transaction not sent", walletErrorText(e));
        }
      } else if (serverConfig?.features.dev_unlocked_signing) {
        it = await api<TxIntent>(`/chain/intents/${it.id}/dev-sign`, { body: {} });
      } else {
        return fail("Connect your wallet", "Connect MetaMask with your linked account to sign this transaction.");
      }
    }
    for (let i = 0; !DONE.has(it.status) && i < 120; i++) {
      await sleep(1000);
      it = await api<TxIntent>(`/chain/intents/${it.id}`);
    }
  } catch (e) {
    const err = e instanceof ApiError ? e : null;
    return fail(err?.code === "CHAIN_REVERT" ? "Transaction reverted" : "Can't send this", e instanceof Error ? e.message : String(e));
  }
  if (it.status !== "confirmed") {
    if (!DONE.has(it.status)) return fail("Still waiting for the chain", "The transaction was sent but isn't confirmed yet. It will appear once it is mined.");
    return fail(it.status === "reverted" ? "Transaction reverted" : "Transaction failed", it.revert_reason ?? it.error ?? it.status);
  }
  await refresh(true);
  toast.success(it.success_message || success, {
    id: t, description: it.block ? `Confirmed in block ${it.block.toLocaleString("en-US")}${it.tx_hash ? ` · ${it.tx_hash.slice(0, 10)}…` : ""}` : undefined,
  });
  return { ok: true };
}

/** Officer endpoints answer once the backend's role wallet has sent the call (?wait=true). */
const officer = (path: string, body: object = {}) => () => api<{ intent: TxIntent }>(path, { body, idempotent: true, query: { wait: true } });
const citizen = (path: string, body: object) => () => api<{ intent: TxIntent }>(path, { body, idempotent: true });
const refuse = async (error: string): Promise<ActResult> => { toast.error("Can't send this", { description: error }); return { ok: false, error }; };

export const landchain = {
  // IdentityRegistry
  submitIdentity: (hash: string, c: "citizen" | "non-citizen") =>
    runIntent("Identity submitted for review", citizen("/identity/submit", { card_hash: hash, citizenship: c })),
  verifyIdentity: (who: string, ok: boolean) =>
    runIntent(ok ? "Identity verified" : "Identity rejected", officer(`/identities/${encodeURIComponent(who)}/${ok ? "verify" : "reject"}`)),

  // TitleRegistry: registration. Documents are uploaded first (vault.uploadDocument) and referenced by id.
  submitApplication: (i: E.ApplicationInput & { documentIds: string[] }) => {
    const err = E.validateBoundary(get().state, i.pillars);
    if (err) return refuse(err);
    return runIntent("Application submitted", citizen("/applications", {
      parcel_id: i.parcelId, interest: i.interest, holder: i.holder, region: i.region, location: i.location,
      plan_number: i.planNumber.trim(), gps_address: i.gpsAddress.trim().toUpperCase(), pillars: i.pillars, documents: i.documentIds,
    }));
  },
  approveApplication: (app: string) => runIntent("Registered: title NFT minted", officer(`/applications/${app}/approve`)),
  rejectApplication: (app: string, reason: string) => runIntent("Application rejected", officer(`/applications/${app}/reject`, { reason })),

  // Fees are off chain (E10): the registrar records an official receipt with the Lands Commission's backend.
  // No transaction and no gas; the backend refuses an approval until the receipts it needs are recorded.
  recordPayment: async (parcelId: string, kind: FeeKind, amount: number, receiptNo: string): Promise<ActResult> => {
    if (!receiptNo.trim()) return refuse("Add the official receipt number");
    try {
      await api(`/parcels/${encodeURIComponent(parcelId)}/payments`, {
        body: { kind, amount_ghs: amount.toFixed(2), receipt_no: receiptNo.trim() }, idempotent: true,
      });
      toast.success(`${kind} receipt recorded`);
      await refresh(true);
      return { ok: true };
    } catch (e) {
      const error = e instanceof Error ? e.message : String(e);
      toast.error("Receipt not recorded", { description: error });
      return { ok: false, error };
    }
  },

  // TitleRegistry: transfer of ownership (the new owner is given by public ID; the backend resolves the address)
  requestTransfer: (parcelId: string, to: string) => {
    if (!/^GH-[0-9a-f]{8}$/i.test(to.trim())) return refuse("Enter the new owner's public ID, e.g. GH-9c2a41d0");
    return runIntent("Transfer requested: waiting for the registrar", citizen("/transfers", { parcel_id: parcelId, to_public_id: to.trim() }));
  },
  cancelTransfer: (trf: string) => runIntent("Transfer cancelled", citizen(`/transfers/${trf}/cancel`, {})),
  approveTransfer: (trf: string) => runIntent("Transfer approved: title moved to the new owner", officer(`/transfers/${trf}/approve`)),
  rejectTransfer: (trf: string, reason: string) => runIntent("Transfer rejected", officer(`/transfers/${trf}/reject`, { reason })),
};

/** For the fee recorder's receipt preview. */
export const receiptHash = (receiptNo: string) => Web3.utils.keccak256(Web3.utils.utf8ToHex(receiptNo.trim().toUpperCase()));

export async function sha256Hex(data: ArrayBuffer | string) {
  const buf = typeof data === "string" ? new TextEncoder().encode(data) : data;
  const d = await crypto.subtle.digest("SHA-256", buf);
  return "0x" + [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
