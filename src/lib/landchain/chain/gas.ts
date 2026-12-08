// Blockchain cost of each transaction on a parcel: gas used × effective gas price. The backend's indexer
// stores every receipt, so this reads them from GET /parcels/{id}/receipt (spec 9.12) instead of the chain.
import { api, type PersonRef } from "../api";

export interface GasCost { hash: string; from: string; gasUsed: number; gasPriceGwei: number; costEth: number; block: number }

interface ReceiptOut {
  transactions: { items: { label: string; tx_hash: string; signed_by: PersonRef | null; block: number; gas_used: number; gas_price_gwei: string; cost_eth: string }[] };
}

/** Gas cost per transaction hash for one parcel (owner and Lands Commission only; empty otherwise). */
export async function receiptCosts(parcelId: string): Promise<Record<string, GasCost>> {
  try {
    const r = await api<ReceiptOut>(`/parcels/${encodeURIComponent(parcelId)}/receipt`);
    return Object.fromEntries(r.transactions.items.map((t) => [t.tx_hash, {
      hash: t.tx_hash, from: t.signed_by?.public_id ?? "", gasUsed: t.gas_used, block: t.block,
      gasPriceGwei: Number(t.gas_price_gwei), costEth: Number(t.cost_eth),
    }]));
  } catch {
    return {};
  }
}
