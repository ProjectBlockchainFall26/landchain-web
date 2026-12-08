// Document vault: the actual files live OFF chain, with the Lands Commission (Supabase Storage behind the
// Django backend, spec 9.4). Their SHA-256 fingerprints go into the parcel record, whose hash is on chain. Files are uploaded BEFORE the
// application is sent, so the backend can check the fingerprints and attach them when the chain confirms.
import { api, ApiError } from "./api";
import { API_URL } from "./chain/config";

export interface StagedDocument { id: string; sha256: string; doc_type: string; name: string; mime: string; size_bytes: number; status: string }

/** POST /documents: stores the file and returns the id to reference in POST /applications. */
export function uploadDocument(file: File, docType: string, sha256?: string): Promise<StagedDocument> {
  const form = new FormData();
  form.set("file", file);
  form.set("doc_type", docType);
  if (sha256) form.set("sha256", sha256);
  return api<StagedDocument>("/documents", { form });
}

export type OpenResult = { ok: true } | { ok: false; reason: string };

/** Opens a document through a short-lived signed link. Only the owner and the Lands Commission may. */
export async function openFile(hash: string, parcelId: string): Promise<OpenResult> {
  // Open the tab first (inside the click) so pop-up blockers allow it, then point it at the signed link.
  const tab = typeof window !== "undefined" ? window.open("about:blank", "_blank") : null;
  try {
    const r = await api<{ url: string }>(`/documents/${hash}/url`, { query: { parcel_id: parcelId } });
    const url = r.url.startsWith("/") ? `${API_URL}${r.url}` : r.url;
    if (tab) tab.location.href = url; else window.open(url, "_blank", "noopener");
    return { ok: true };
  } catch (e) {
    tab?.close();
    return { ok: false, reason: e instanceof ApiError || e instanceof Error ? e.message : String(e) };
  }
}

/** "Have a copy? Check it against the register." Only the fingerprint is sent; the file stays on this device. */
export function checkDocument(parcelId: string, sha256: string) {
  return api<{ match: boolean; doc_type: string | null; message: string }>(`/parcels/${encodeURIComponent(parcelId)}/documents/check`, { body: { sha256 } });
}
