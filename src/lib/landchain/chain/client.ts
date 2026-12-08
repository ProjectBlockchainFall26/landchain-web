// The citizen's own wallet. Everything else about the chain goes through the backend (spec 6.2):
//   - Reads come from the backend's index of the contracts (GET /parcels, /activity, ...).
//   - Lands Commission officers never sign in the browser: the backend signs with the role wallets it holds.
//   - Citizens' calls (submitProfile, submitApplication, requestTransfer, cancelTransfer) must come from their
//     own address because the contracts check msg.sender. The backend prepares the unsigned transaction and
//     MetaMask only signs and sends exactly that (eth_sendTransaction). On a local Ganache chain the backend
//     can send it for the demo accounts instead (POST /chain/intents/{id}/dev-sign).
import Web3 from "web3";
import { CHAIN_ID, chainName, RPC_URL_PUBLIC } from "./config";

/** Pseudonymous public ID shown in the app (same as IdentityRegistry.publicIdOf): GH- + first 4 bytes of keccak256(address). */
export function publicIdOf(address: string) {
  return "GH-" + Web3.utils.keccak256(address.toLowerCase()).slice(2, 10);
}

/** keccak256("landchain-card:" + normalised card). Only this hash is sent; the card number never leaves the browser. */
export function chainCardHash(card: string) {
  return Web3.utils.keccak256(Web3.utils.utf8ToHex(`landchain-card:${card.trim().toUpperCase().replace(/\s+/g, "")}`));
}

// ---------- MetaMask ----------
interface Eip1193 { request(args: { method: string; params?: unknown[] }): Promise<unknown>; on?(e: string, cb: (...a: unknown[]) => void): void }
const eth = (): Eip1193 | undefined => (typeof window !== "undefined" ? (window as unknown as { ethereum?: Eip1193 }).ethereum : undefined);
export const hasMetaMask = () => !!eth();

let mmAddress: string | null = null;
export const metaMaskAddress = () => mmAddress;

/** Connects MetaMask, switching it to (or adding) the backend's chain. Returns the selected address, lowercase. */
export async function connectMetaMask(onChange?: (address: string | null) => void): Promise<string> {
  const provider = eth();
  if (!provider) throw new Error("MetaMask is not installed in this browser");
  const [address] = (await provider.request({ method: "eth_requestAccounts" })) as string[];
  if (!address) throw new Error("No account was shared from MetaMask");
  await ensureChain(provider);
  mmAddress = address.toLowerCase();
  provider.on?.("accountsChanged", (a) => {
    mmAddress = (a as string[])[0]?.toLowerCase() ?? null;
    onChange?.(mmAddress);
  });
  return mmAddress;
}

async function ensureChain(provider: Eip1193) {
  if (!CHAIN_ID) throw new Error("The backend hasn't said which chain it uses yet. Try again in a moment.");
  const hexId = "0x" + CHAIN_ID.toString(16);
  if ((await provider.request({ method: "eth_chainId" })) === hexId) return;
  try {
    await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hexId }] });
  } catch {
    if (!RPC_URL_PUBLIC) throw new Error(`Switch MetaMask to ${chainName} (chain ${CHAIN_ID}) and try again.`);
    await provider.request({
      method: "wallet_addEthereumChain",
      params: [{ chainId: hexId, chainName, rpcUrls: [RPC_URL_PUBLIC], nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 } }],
    });
  }
}

/** personal_sign for wallet linking (Sign-In with Ethereum, spec 5.4). */
export async function signMessage(address: string, message: string): Promise<string> {
  const provider = eth();
  if (!provider) throw new Error("MetaMask is not installed in this browser");
  return (await provider.request({ method: "personal_sign", params: [Web3.utils.utf8ToHex(message), address] })) as string;
}

/** Sends the transaction the backend prepared, unchanged, from the connected account. Returns its hash. */
export async function sendPrepared(tx: Record<string, string>): Promise<string> {
  const provider = eth();
  if (!provider) throw new Error("Connect MetaMask to sign this transaction");
  await ensureChain(provider);
  const { chainId: _ignored, ...params } = tx; // MetaMask rejects a chainId field in eth_sendTransaction on some versions
  return (await provider.request({ method: "eth_sendTransaction", params: [params] })) as string;
}

/** MetaMask rejects with plain objects ({ code, message }), not Errors. */
export function walletErrorText(e: unknown): string {
  if (e && typeof e === "object") {
    const o = e as { code?: number; message?: string };
    if (o.code === 4001) return "You cancelled the transaction in your wallet";
    if (o.code === -32002) return "MetaMask already has a request open. Click the MetaMask icon to finish it.";
    if (o.message) return o.message;
  }
  return e instanceof Error ? e.message : String(e);
}
