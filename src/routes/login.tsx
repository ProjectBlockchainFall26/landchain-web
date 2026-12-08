import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Eye, Landmark, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/lc/Shell";
import { Mono } from "@/components/lc/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { chainSnapshot, signIn, signInDemo, signOut, useChain } from "@/lib/landchain/store";
import { chainName } from "@/lib/landchain/chain/config";
import { SUPABASE_ENABLED } from "@/lib/landchain/auth";
import type { DemoAccount } from "@/lib/landchain/api";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in · LandChain Ghana" },
      { name: "description", content: "Sign in to LandChain to register land and verify titles." },
      { property: "og:title", content: "Sign in · LandChain Ghana" },
      { property: "og:description", content: "Sign in with your Ghana Card. Your card number is hashed, never stored." },
    ],
  }),
  component: Login,
});

/** Formats raw input as GHA-XXXXXXXXX-X while typing. */
export function formatCard(raw: string) {
  const digits = raw.toUpperCase().replace(/^GHA/, "").replace(/\D/g, "").slice(0, 10);
  if (!digits) return raw.toUpperCase().startsWith("G") ? raw.toUpperCase().slice(0, 4) : "";
  return `GHA-${digits.slice(0, 9)}${digits.length > 9 ? `-${digits.slice(9)}` : ""}`;
}

function Login() {
  return <ChainLogin />;
}

function Hero() {
  return (
    <div className="flex flex-col justify-between bg-primary p-8 text-primary-foreground lg:p-12">
      <div className="flex items-center gap-2.5 text-lg font-semibold"><span className="grid size-8 place-items-center rounded-lg bg-primary-foreground/15"><Landmark className="size-4" /></span>LandChain</div>
      <div className="my-10 max-w-md">
        <h1 className="text-3xl font-semibold leading-tight lg:text-4xl">One plot. One title. One owner.</h1>
        <p className="mt-3 text-primary-foreground/80">Your land, registered by the Lands Commission and recorded on the blockchain, where no one can quietly change who owns it.</p>
      </div>
      <p className="flex items-center gap-2 text-sm text-primary-foreground/70"><ShieldCheck className="size-4" />Your Ghana Card number is hashed in your browser and never stored.</p>
    </div>
  );
}

/**
 * Sign in to the LandChain backend: email + password through Supabase Auth (spec 5.2). Citizens link MetaMask
 * afterwards; Lands Commission officers never need a wallet because the backend signs for them. On a local
 * chain the backend also lists one-click demo accounts.
 */
function ChainLogin() {
  const { status, demo, devHeader } = useChain();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [demoPassword, setDemoPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const done = (officer: boolean) => navigate({ to: officer ? "/review" : "/map", replace: true });
  const groups: [string, DemoAccount[]][] = [
    ["Citizens", demo.filter((a) => a.kind === "citizen")],
    ["Lands Commission", demo.filter((a) => a.kind === "officer")],
  ];
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <Hero />
      <div className="flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-sm">
          <div className="lg:hidden"><Logo /></div>
          <h2 className="mt-6 text-2xl font-semibold lg:mt-0">Sign in</h2>
          <p className="mt-1 text-sm text-muted-foreground">Connected to <b className="text-foreground">{chainName}</b> through the LandChain backend. Every action is a real transaction on the LandChain contracts.</p>

          {status.kind === "error" && <p className="mt-4 rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad" role="alert">{status.error}</p>}
          {error && <p className="mt-4 rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad" role="alert">{error}</p>}

          {SUPABASE_ENABLED ? (
            <form className="mt-6 space-y-3" onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true); setError(null);
              const r = await signIn(email, password);
              setBusy(false);
              if (r.ok) done(chainSnapshot().me?.kind === "officer"); else setError(r.error ?? "Couldn't sign in");
            }}>
              <Input type="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <Input type="password" autoComplete="current-password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              <Button className="w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
              <p className="text-xs text-muted-foreground">Citizens: after signing in, connect MetaMask and link your Ghana Card on the Identity page.</p>
            </form>
          ) : !devHeader && (
            <p className="mt-6 rounded-lg border px-3 py-2 text-sm text-muted-foreground">Sign-in isn't configured for this build. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.</p>
          )}

          {demo.length > 0 && (
            <div className="mt-8 rounded-xl border bg-card p-4 text-xs">
              <div className="mb-1 font-semibold uppercase tracking-wide text-muted-foreground">Demo accounts · no wallet needed</div>
              <p className="mb-2 text-muted-foreground">The backend signs for these on the local chain: Ganache's unlocked accounts for citizens, the Lands Commission's role wallets for officers.</p>
              {!devHeader && <Input type="password" className="mb-2 h-8 text-xs" placeholder="Demo password" value={demoPassword} onChange={(e) => setDemoPassword(e.target.value)} />}
              {groups.map(([label, list]) => list.length > 0 && (
                <div key={label} className="mt-2">
                  <div className="px-1.5 pb-1 text-muted-foreground">{label}</div>
                  {list.map((a) => (
                    <button key={a.email} type="button" disabled={busy} onClick={async () => {
                      setBusy(true); setError(null);
                      const r = await signInDemo(a, demoPassword);
                      setBusy(false);
                      if (r.ok) done(a.kind === "officer"); else setError(r.error ?? "Couldn't sign in");
                    }} className="flex w-full justify-between rounded px-1.5 py-1 text-left hover:bg-muted">
                      <span>{a.name}</span><Mono>{a.kind === "officer" ? a.roles.join(", ") : a.public_id}</Mono>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}

          <Button variant="outline" className="mt-6 w-full" onClick={async () => { await signOut(); navigate({ to: "/verify" }); }}>
            <Eye className="size-4" />Continue as public visitor (read only)
          </Button>
        </div>
      </div>
    </div>
  );
}
