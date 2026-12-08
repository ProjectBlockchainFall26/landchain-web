// Builds the app's ChainState from the LandChain backend (spec 16, "loadChainState() becomes GET /parcels,
// /activity, /me/notifications, ..."). The backend's indexer follows the contracts into Postgres and applies
// the privacy rules, so this file only maps the API's JSON onto the shapes the screens already use.
import {
  all, api, ms,
  type ApiActivity, type ApiApplication, type ApiEnquiry, type ApiHistory, type ApiIdentity, type ApiMe, type ApiNotification,
  type ApiParcel, type ApiPayment, type ApiTransfer, type DemoAccount, type Page, type PersonRef,
} from "../api";
import type { Enquiry } from "../enquiries";
import type { Account, Application, ChainState, Decision, HistoryEvent, IdentityStatus, Interest, Notification, Parcel, Payment, Role, TransferRequest, Tx } from "../types";

const ROLE_LABELS: Role[] = ["Citizen", "Registrar", "Identity officer"];
const roles = (labels: string[]): Role[] => labels.filter((r): r is Role => (ROLE_LABELS as string[]).includes(r));

/** Account id for the signed-in person: their public ID once a wallet is linked. */
export const meId = (me: ApiMe) => me.public_id ?? `user:${me.user_id}`;

export function meAccount(me: ApiMe): Account {
  const r = roles(me.roles);
  const officer = me.kind === "officer";
  return {
    id: meId(me), name: me.full_name || me.email || "You", address: me.wallet_address ?? undefined,
    kind: officer ? "officer" : "citizen",
    roles: officer ? r.filter((x) => x !== "Citizen") : ["Citizen"],
    identity: officer ? "verified" : me.identity.status,
    citizenship: me.identity.citizenship ?? undefined,
    cardHash: me.identity.card_hash ?? undefined,
  };
}

export interface Loaded { state: ChainState; enquiries: Enquiry[] }

export async function loadChainState(me: ApiMe | null, demo: DemoAccount[], block: number): Promise<Loaded> {
  const people = new Map<string, Account>();
  const put = (a: Account) => {
    const old = people.get(a.id);
    // Keep the most informative version: a real name beats a public-ID label, known roles beat none.
    people.set(a.id, old ? {
      ...old, ...a,
      name: a.name !== a.id ? a.name : old.name,
      roles: a.roles.length > (old.roles.length ?? 0) ? a.roles : old.roles,
      identity: a.identity !== "none" ? a.identity : old.identity,
      address: a.address ?? old.address,
    } : a);
  };
  const ref = (p: PersonRef | null | undefined) => {
    if (!p) return "";
    put({ id: p.public_id, name: p.name ?? p.label, kind: p.kind, roles: p.kind === "officer" ? [] : ["Citizen"], identity: "none" });
    return p.public_id;
  };

  for (const d of demo) {
    if (!d.public_id) continue;
    const officer = d.kind === "officer";
    put({
      id: d.public_id, name: d.name, address: d.address?.toLowerCase(), kind: d.kind,
      roles: officer ? roles(d.roles).filter((r) => r !== "Citizen") : ["Citizen"],
      identity: officer ? "verified" : ((d.identity as IdentityStatus | undefined) ?? "none"),
      citizenship: d.citizenship === "non-citizen" ? "non-citizen" : d.identity && d.identity !== "none" ? "citizen" : undefined,
    });
  }

  const signedIn = !!me;
  const officer = me?.kind === "officer";
  const [list, activity, notes, apps, trfs, idents, enqs] = await Promise.all([
    all<ApiParcel>("/parcels", { status: "pending,registered,transfer_pending,rejected" }),
    api<Page<ApiActivity>>("/activity", { query: { page_size: 200 } }).then((r) => r.results),
    signedIn ? api<Page<ApiNotification>>("/me/notifications", { query: { page_size: 50 } }).then((r) => r.results) : Promise.resolve([]),
    signedIn ? all<ApiApplication>("/applications", { decision: "waiting,approved,rejected" }) : Promise.resolve([]),
    signedIn ? all<ApiTransfer>("/transfers") : Promise.resolve([]),
    officer ? Promise.all(["pending", "verified", "rejected"].map((st) => all<ApiIdentity>("/identities", { status: st }))).then((x) => x.flat()) : Promise.resolve([]),
    signedIn && !officer ? all<ApiEnquiry>("/me/enquiries") : Promise.resolve([]),
  ]);

  // Detail (documents, application, open transfer, visibility), history and fees, per parcel.
  const details = await Promise.all(list.map(async (p) => {
    const id = encodeURIComponent(p.parcel_id);
    const [d, h] = await Promise.all([api<ApiParcel>(`/parcels/${id}`), api<{ results: ApiHistory[] }>(`/parcels/${id}/history`)]);
    const pays = d.visibility === "private"
      ? await api<{ results: ApiPayment[] }>(`/parcels/${id}/payments`).then((r) => r.results).catch(() => [])
      : [];
    return { d, history: h.results, pays };
  }));

  const parcels: Parcel[] = details.map(({ d }) => ({
    id: d.parcel_id, recordId: d.record_id, titleNo: d.title_no ?? undefined,
    interest: d.interest as Interest, holder: d.holder, region: d.region, location: d.location,
    planNumber: d.plan_number, gpsAddress: d.gps_address ?? "",
    acres: Number(d.acres), status: d.status,
    owner: ref(d.owner), owners: d.owners.map(ref),
    pillars: d.boundary.pillars.map(([lat, lng]) => [lat, lng] as [number, number]),
    registeredAt: ms(d.registered_at) || undefined, updatedAt: ms(d.updated_at),
    docs: (d.documents ?? []).map((x) => ({ type: x.doc_type, hash: x.sha256, canOpen: x.can_open, fileAvailable: x.file_available })),
    visibility: d.visibility ?? "public",
    record: d.record,
  }));

  // Applications: officers and applicants get the list; everyone sees each parcel's latest application.
  const appById = new Map<string, Application>();
  const addApp = (a: { id: string; parcel_id?: string; applicant: PersonRef; created_at: string; decision: string; decided_by: PersonRef | null; decided_at: string | null; reason: string | null }, parcelId: string) =>
    appById.set(a.id, {
      id: a.id, parcelId, applicant: ref(a.applicant), createdAt: ms(a.created_at), decision: a.decision as Decision,
      by: ref(a.decided_by) || undefined, at: ms(a.decided_at) || undefined, reason: a.reason ?? undefined,
    });
  for (const { d } of details) if (d.application) addApp(d.application, d.parcel_id);
  for (const a of apps) addApp(a, a.parcel_id);

  const trfById = new Map<string, TransferRequest>();
  const addTrf = (t: ApiTransfer) => trfById.set(t.id, {
    id: t.id, parcelId: t.parcel_id, from: ref(t.from), to: ref(t.to), requestedAt: ms(t.requested_at), decision: t.decision,
    by: ref(t.decided_by) || undefined, at: ms(t.decided_at) || undefined, reason: t.reason ?? undefined,
  });
  for (const { d } of details) if (d.open_transfer) addTrf(d.open_transfer);
  for (const t of trfs) addTrf(t);

  const payments: Payment[] = details.flatMap(({ pays }) => pays.map((p) => ({
    id: p.id, parcelId: p.parcel_id, kind: p.kind, amount: Number(p.amount_ghs), receiptHash: p.receipt_hash,
    payer: ref(p.payer), recordedBy: ref(p.recorded_by), at: ms(p.at), block: p.block, tx: p.tx_hash,
    transferId: p.transfer_id ?? undefined,
  })));

  const history: HistoryEvent[] = details.flatMap(({ history: h }) => h.map((x) => ({
    parcelId: x.parcel_id, type: x.type as HistoryEvent["type"], text: x.text, at: ms(x.at), block: x.block, tx: x.tx_hash,
  })));

  const txs: Tx[] = activity.map((a) => ({
    hash: a.tx_hash ?? "", contract: a.contract, fn: a.function, args: a.args_label, from: ref(a.from),
    block: a.block ?? 0, at: ms(a.at), status: a.status, error: a.error ?? undefined,
  }));

  for (const i of idents) {
    put({
      id: i.public_id, name: i.name || i.public_id, address: i.address?.toLowerCase(), kind: "citizen", roles: ["Citizen"],
      identity: i.status as IdentityStatus, citizenship: i.citizenship === "non-citizen" ? "non-citizen" : "citizen", cardHash: i.card_hash,
    });
  }

  const myId = me ? meId(me) : "public";
  if (me) put(meAccount(me));
  const notifications: Notification[] = notes.map((n) => ({ to: n.audience === "me" ? myId : n.audience, text: n.text, at: ms(n.at) }));
  const enquiries: Enquiry[] = enqs.map((e) => ({
    id: e.id, parcelId: e.parcel_id, to: myId, from: e.from_public_id, name: e.name, contact: e.contact, message: e.message,
    at: ms(e.at), status: e.status,
  }));

  return {
    state: {
      block,
      accounts: [...people.values(), { id: "public", name: "Public visitor", kind: "public", roles: [], identity: "none" }],
      parcels,
      applications: [...appById.values()].sort((a, b) => Number(a.id.slice(4)) - Number(b.id.slice(4))),
      transfers: [...trfById.values()].sort((a, b) => Number(a.id.slice(4)) - Number(b.id.slice(4))),
      payments, history, txs, notifications,
    },
    enquiries,
  };
}
