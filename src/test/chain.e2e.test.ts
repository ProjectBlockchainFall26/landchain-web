// @vitest-environment node
// (Node, not jsdom: jsdom's FormData/File aren't understood by Node's fetch, so document uploads would never finish.)
//
// End-to-end: drives the real service layer (the same landchain.* calls the screens make) through the LandChain
// backend, which reads and writes the contracts on a local chain (identity, registration, transfers) and keeps the
// off-chain side (parcel details sealed by a hash on chain, fee receipts).
//
//   cd ../landchain-contracts && npm run chain:fresh          (terminal 1)
//   npm run setup:local
//   cd ../landchain-backend && python manage.py sync_contracts && python manage.py seed_demo_users
//   python manage.py runserver   (DEBUG, DEV_AUTH, DEMO_MODE, CHAIN_ALLOW_UNLOCKED_SIGNING, INDEXER_INLINE on)
//   VITE_API_URL=http://127.0.0.1:8000 npm run test:e2e
//
// Skipped otherwise, so `npm test` works without a backend. Needs a freshly seeded chain (Efua starts unverified).
import { beforeAll, describe, expect, it } from "vitest";
import { chainSnapshot, hashCard, landchain, reloadChain, sha256Hex, signInDemo } from "@/lib/landchain/store";
import { uploadDocument } from "@/lib/landchain/vault";
import { areaAcres, makeQuad } from "@/lib/landchain/geo";

const run = process.env["LANDCHAIN_E2E"] === "1";

const stateNow = () => chainSnapshot().state;
const demo = (name: string) => chainSnapshot().demo.find((a) => a.name === name)!;
const idOf = (name: string) => demo(name).public_id!;
const parcel = (id: string) => stateNow().parcels.find((p) => p.id === id)!;
const as = async (name: string) => expect((await signInDemo(demo(name))).ok).toBe(true);

async function pdf(label: string) {
  const bytes = new TextEncoder().encode(`%PDF-1.4\n% LandChain e2e ${label} ${Date.now()}\n`);
  const file = new File([bytes], `${label}.pdf`, { type: "application/pdf" });
  return { file, hash: await sha256Hex(bytes.buffer as ArrayBuffer) };
}

describe.runIf(run)("LandChain through the backend", () => {
  beforeAll(async () => {
    await reloadChain();
    expect(chainSnapshot().status.kind).toBe("ok");
    expect(chainSnapshot().devHeader).toBe(true);
  }, 60_000);

  it("reads the seeded register from the backend's index", async () => {
    await as("Ama Owusu"); // GA-BRK-0002's owner sees its fees
    const s = stateNow();
    expect(parcel("GA-BRK-0002").planNumber).toMatch(/^SER B/); // off chain, joined by the record hash
    expect(parcel("GA-BRK-0002").record).toMatchObject({ stored: true, matches: true });
    expect(parcel("GA-BRK-0002").docs.map((d) => d.type)).toEqual(["Site plan", "Indenture", "Search report"]);
    expect(s.payments.filter((p) => p.parcelId === "GA-BRK-0002").map((p) => p.kind)).toEqual(["Official search", "Stamp duty", "First registration"]);
    expect(s.block).toBeGreaterThan(0);
    expect(parcel("GA-BRK-0002").status).toBe("registered");
    expect(parcel("GA-BRK-0006").status).toBe("transfer_pending");
    expect(parcel("GA-BRK-0013").status).toBe("pending");
    expect(parcel("GA-BRK-0001").owner).toBe(idOf("Kofi Mensah"));
    expect(parcel("GA-BRK-0001").owners).toEqual([idOf("Yaw Boakye"), idOf("Kofi Mensah")]);
    expect(s.history.some((h) => h.parcelId === "GA-BRK-0001" && h.type === "Transfer")).toBe(true);
    expect(s.txs.some((t) => t.contract === "TitleRegistry" && t.fn === "approveApplication")).toBe(true);
  }, 60_000);

  it("a refused call comes back with the contract's message and is logged as reverted", async () => {
    await as("Kofi Mensah");
    const r = await landchain.requestTransfer("GA-BRK-0002", idOf("Yaw Boakye")); // Ama's land
    expect(r.ok).toBe(false);
    expect(r.error).toContain("Only the owner can transfer this title");
    expect(stateNow().txs.find((t) => t.status === "Reverted")?.error).toContain("Only the owner can transfer this title");
  }, 60_000);

  it("a citizen can't approve a registration", async () => {
    await as("Kofi Mensah");
    const app = stateNow().applications.find((a) => a.parcelId === "GA-BRK-0014");
    const r = await landchain.approveApplication(app?.id ?? "APP-14");
    expect(r.ok).toBe(false);
  }, 60_000);

  it("runs the whole life of a parcel: identity → documents → apply → registrar → title NFT → transfer", async () => {
    const efua = idOf("Efua Mensah");
    await as("Efua Mensah");
    expect((await landchain.submitIdentity(hashCard("GHA-700000006-6"), "citizen")).ok).toBe(true);
    await as("Lands Commission");
    expect((await landchain.verifyIdentity(efua, true)).ok).toBe(true);

    await as("Efua Mensah");
    const id = `GA-BRK-${String(9000 + (Date.now() % 900)).padStart(4, "0")}`;
    const pillars = makeQuad(-1500 - (Date.now() % 7) * 140, 1100, 3.2, 5);
    const files = await Promise.all(["Site plan", "Indenture", "Search report"].map(async (type) => ({ type, ...(await pdf(type)) })));
    const documentIds = await Promise.all(files.map(async (f) => (await uploadDocument(f.file, f.type, f.hash)).id));
    const applied = await landchain.submitApplication({
      parcelId: id, interest: "Customary freehold", holder: "Berekuso Stool", region: "Eastern", location: "Berekuso, Eastern Region",
      planNumber: "SER B9001/26", gpsAddress: "EA-1805-5795", pillars, docs: files.map(({ type, hash }) => ({ type, hash })), documentIds,
    });
    expect(applied).toEqual({ ok: true });
    expect(parcel(id).status).toBe("pending");
    expect(parcel(id).acres).toBeCloseTo(areaAcres(pillars), 2);
    expect(parcel(id).docs.map((d) => d.hash)).toEqual(files.map((f) => f.hash));
    expect(parcel(id).planNumber).toBe("SER B9001/26");
    expect(parcel(id).record?.matches).toBe(true);
    const app = stateNow().applications.find((a) => a.parcelId === id)!;

    await as("Lands Commission");
    const early = await landchain.approveApplication(app.id);
    expect(early.error).toContain("Record the stamp duty receipt before approving");
    const rcpt = `E2E-${Date.now()}`;
    expect((await landchain.recordPayment(id, "Stamp duty", 1920, `${rcpt}-SD`)).ok).toBe(true);
    expect((await landchain.recordPayment(id, "First registration", 4712, `${rcpt}-REG`)).ok).toBe(true);
    expect((await landchain.recordPayment(id, "First registration", 4712, `${rcpt}-REG`)).error).toContain("already been recorded");
    expect((await landchain.approveApplication(app.id)).ok).toBe(true);
    expect(stateNow().payments.filter((p) => p.parcelId === id).map((p) => p.amount)).toEqual([1920, 4712]);
    expect(parcel(id).status).toBe("registered");
    expect(parcel(id).titleNo).toBeGreaterThan(0);
    expect(parcel(id).owners).toEqual([efua]);

    await as("Efua Mensah");
    expect((await landchain.requestTransfer(id, idOf("Ama Owusu"))).ok).toBe(true);
    expect(parcel(id).status).toBe("transfer_pending");
    expect(parcel(id).owner).toBe(efua);

    await as("Lands Commission");
    const trf = stateNow().transfers.find((t) => t.parcelId === id && t.decision === "waiting")!;
    expect((await landchain.approveTransfer(trf.id)).error).toContain("Record the transfer fee before approving");
    expect((await landchain.recordPayment(id, "Transfer", 3892, `${rcpt}-TRF`)).ok).toBe(true);
    expect((await landchain.approveTransfer(trf.id)).ok).toBe(true);
    expect(parcel(id).owner).toBe(idOf("Ama Owusu"));
    expect(parcel(id).owners).toEqual([efua, idOf("Ama Owusu")]);
    expect(stateNow().history.filter((h) => h.parcelId === id).map((h) => h.type))
      .toEqual(["Application", "Registration", "Transfer requested", "Transfer"]);
  }, 180_000);

  it("the registrar settles the seeded transfer request", async () => {
    await as("Lands Commission");
    const t = stateNow().transfers.find((x) => x.parcelId === "GA-BRK-0006" && x.decision === "waiting")!;
    expect((await landchain.recordPayment("GA-BRK-0006", "Transfer", 8757, `E2E-${Date.now()}-0006`)).ok).toBe(true);
    expect((await landchain.approveTransfer(t.id)).ok).toBe(true);
    expect(parcel("GA-BRK-0006").owner).toBe(idOf("Kofi Mensah"));
  }, 60_000);
});
