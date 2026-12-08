// Enquiries from people interested in a parcel. They go to the owner WITHOUT revealing the owner's identity:
// the enquirer sees only the public ID; the owner reads the message and decides whether to get in touch.
//
// Messages hold personal contact details, so they never go on chain. They live in the backend (spec 9.11):
// anyone may send one, and only the current owner can read them.
import { api } from "./api";
import { chainSnapshot, reloadChain, useChain } from "./store";

export interface Enquiry {
  id: string;
  parcelId: string;
  to: string; // owner's public ID (the signed-in owner, for their inbox)
  from: string; // enquirer's public ID, or "public"
  name: string;
  contact: string;
  message: string;
  at: number;
  status: "new" | "read" | "answered";
}

export async function sendEnquiry(e: { parcelId: string; name: string; contact: string; message: string }) {
  const r = await api<{ message: string }>(`/parcels/${encodeURIComponent(e.parcelId)}/enquiries`, {
    body: { name: e.name, contact: e.contact, message: e.message },
  });
  return r.message;
}

export async function markEnquiry(id: string, status: Enquiry["status"]) {
  if (chainSnapshot().enquiries.find((e) => e.id === id)?.status === status) return;
  await api(`/enquiries/${id}`, { method: "PATCH", body: { status } });
  await reloadChain();
}

/** The signed-in owner's inbox. */
export function useEnquiries(): Enquiry[] {
  return useChain().enquiries;
}
