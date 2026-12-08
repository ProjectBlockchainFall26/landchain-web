import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Activity, Bell, Check, ChevronDown, Map as MapIcon, Menu, PanelLeftClose, PanelLeftOpen, Plus, Search, ShieldCheck, User, X, LandPlot, Info,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useMe, useChain, signInDemo, signOut, connectWallet, reloadChain } from "@/lib/landchain/store";
import type { Account } from "@/lib/landchain/types";
import { hasMetaMask } from "@/lib/landchain/chain/client";
import { getParcel } from "@/lib/landchain/engine";
import { fmtDate, blockNo } from "@/lib/landchain/format";
import { pendingCountFor } from "@/lib/landchain/queue";
import { useEnquiries } from "@/lib/landchain/enquiries";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { toast } from "sonner";

interface NavItem {
  to: "/map" | "/parcels" | "/register" | "/review" | "/identity" | "/verify" | "/activity" | "/assumptions";
  label: string;
  icon: typeof MapIcon;
  badge?: boolean;
  kinds?: readonly Account["kind"][];
}

interface NavGroup {
  group: string;
  items: readonly NavItem[];
}

const NAV: readonly NavGroup[] = [
  { group: "Land", items: [
    { to: "/map", label: "Land Map", icon: MapIcon },
    { to: "/parcels", label: "My Parcels", icon: LandPlot, kinds: ["citizen"] },
    { to: "/register", label: "Register Land", icon: Plus, kinds: ["citizen"] },
  ] },
  { group: "Lands Commission", items: [{ to: "/review", label: "Review Queue", icon: Check, badge: true, kinds: ["officer"] }] },
  { group: "Account", items: [{ to: "/identity", label: "Identity", icon: User, kinds: ["citizen"] }] },
  { group: "Records", items: [
    { to: "/verify", label: "Verify a Title", icon: ShieldCheck },
    { to: "/activity", label: "Activity Log", icon: Activity },
    { to: "/assumptions", label: "Assumptions", icon: Info },
  ] },
];

function navFor(kind: Account["kind"]) {
  return NAV
    .map((g) => ({ group: g.group, items: g.items.filter((it) => !it.kinds || it.kinds.includes(kind)) }))
    .filter((g) => g.items.length > 0);
}

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground"><LandPlot className="size-4" /></span>
      {!compact && <span className="text-lg font-semibold tracking-tight">LandChain</span>}
    </div>
  );
}

function Sidebar({ collapsed, onToggle, onNavigate }: { collapsed: boolean; onToggle?: () => void; onNavigate?: () => void }) {
  const { s, me } = useMe();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const queueCount = pendingCountFor(s, me);
  const groups = navFor(me.kind);
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 py-4">
        <Link to="/" aria-label="LandChain home"><Logo compact={collapsed} /></Link>
        {onToggle && (
          <button onClick={onToggle} className="text-muted-foreground hover:text-foreground" aria-label="Collapse sidebar">
            {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          </button>
        )}
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-2">
        {groups.map((g) => (
          <div key={g.group}>
            {!collapsed && <div className="px-2 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{g.group}</div>}
            {g.items.map((it) => {
              const active = path.startsWith(it.to);
              return (
                <Link key={it.to} to={it.to} onClick={onNavigate} title={it.label}
                  className={cn("flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors",
                    active ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground" : "text-sidebar-foreground hover:bg-muted")}>
                  <it.icon className="size-4 shrink-0" />
                  {!collapsed && <span className="flex-1">{it.label}</span>}
                  {!collapsed && it.badge && queueCount > 0 && (
                    <span className="grid size-5 place-items-center rounded-full bg-bad text-[11px] font-semibold text-primary-foreground">{queueCount}</span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      {!collapsed && <ChainCard />}
      <p className="sr-only">Signed in as {me.name}</p>
    </div>
  );
}

/** Which chain the backend follows, how far it has indexed, and whether the backend can be reached. */
function ChainCard() {
  const { status } = useChain();
  const dot = status.kind === "ok" ? "bg-ok" : status.kind === "error" ? "bg-bad" : "bg-muted-foreground";
  const name = status.name;
  return (
    <div className="m-3 rounded-xl border p-3 text-xs">
      <div className="flex items-center gap-1.5"><span className={cn("size-2 rounded-full", dot)} /><span className="font-medium">{name}</span>
        {status.kind === "ok" && <span className="text-muted-foreground">· block {blockNo(status.indexedBlock)}</span>}</div>
      {status.kind === "ok" && <p className="mt-2 text-muted-foreground">Live LandChain contracts, read and written through the LandChain backend. Every action is a real transaction.</p>}
      {status.kind === "loading" && <p className="mt-2 text-muted-foreground">Connecting to the LandChain backend…</p>}
      {status.kind === "error" && <p className="mt-2 text-bad">{status.error}</p>}
      <button onClick={() => void reloadChain()} className="mt-3 font-medium text-primary hover:underline">Reload</button>
    </div>
  );
}

const initials = (n: string) => n.split(/\s+/).filter((w) => /^[A-Z]/.test(w)).slice(0, 2).map((w) => w[0]).join("");
export function roleLine(a: { kind: string; roles: string[]; id: string }) {
  if (a.kind === "public") return "No wallet, read only";
  if (a.kind === "officer") return `Lands Commission · ${a.roles.join(", ")}`;
  return `Citizen · ${a.id}`;
}

function AccountSwitcher() {
  const { me, profile } = useMe();
  const { demo, devHeader } = useChain();
  const navigate = useNavigate();
  // Quick switching between demo accounts only works with the local backend's dev login.
  const quick = devHeader ? demo : [];
  const groups = [
    { label: "Citizens", list: quick.filter((a) => a.kind === "citizen") },
    { label: "Lands Commission", list: quick.filter((a) => a.kind === "officer") },
  ].filter((g) => g.list.length > 0);
  const needsWallet = !!profile && profile.kind === "citizen" && hasMetaMask();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2.5 rounded-lg px-1.5 py-1 hover:bg-muted">
        <span className="grid size-9 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{initials(me.name) || "?"}</span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-sm font-medium">{me.name}</span>
          <span className="block text-xs text-muted-foreground">{roleLine(me)}</span>
        </span>
        <ChevronDown className="size-4 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        {groups.map((g, i) => (
          <div key={g.label}>
            {i > 0 && <DropdownMenuSeparator />}
            <DropdownMenuLabel className="text-xs text-muted-foreground">{g.label}</DropdownMenuLabel>
            {g.list.map((a) => (
              <DropdownMenuItem key={a.email} onClick={async () => {
                const r = await signInDemo(a);
                if (r.ok) toast(`Now acting as ${a.name}`); else toast.error("Couldn't switch account", { description: r.error });
              }} className="flex items-center gap-2">
                <span className="flex-1">
                  <span className="block text-sm">{a.name}</span>
                  <span className="block text-xs text-muted-foreground">{a.kind === "officer" ? `Lands Commission · ${a.roles.join(", ")}` : `Citizen · ${a.public_id}`}</span>
                </span>
                {a.public_id === me.id && <Check className="size-4 text-primary" />}
              </DropdownMenuItem>
            ))}
          </div>
        ))}
        {groups.length > 0 && <DropdownMenuSeparator />}
        {needsWallet && <DropdownMenuItem onClick={() => void connectWallet()}>{profile?.wallet_address ? "Connect MetaMask" : "Link MetaMask wallet"}</DropdownMenuItem>}
        {profile
          ? <DropdownMenuItem onClick={async () => { await signOut(); navigate({ to: "/login", replace: true }); }} className="text-bad">Sign out</DropdownMenuItem>
          : <DropdownMenuItem onClick={() => navigate({ to: "/login" })}>Sign in</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Notifications() {
  const { s, me } = useMe();
  const enquiries = useEnquiries().filter((e) => e.to === me.id && e.status === "new")
    .map((e) => ({ to: me.id, text: `New enquiry about ${e.parcelId} from ${e.name}. Open the title to read it.`, at: e.at }));
  const mine = [...enquiries, ...s.notifications.filter((n) => n.to === me.id || me.roles.some((r) => n.to === `role:${r}`))].slice(0, 8);
  const attention = pendingCountFor(s, me) > 0 || mine.length > 0;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="relative grid size-9 place-items-center rounded-lg hover:bg-muted" aria-label="Notifications">
        <Bell className="size-5 text-muted-foreground" />
        {attention && <span className="absolute right-2 top-2 size-2 rounded-full bg-bad" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel>Notifications</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {mine.length === 0 && <p className="px-2 py-3 text-sm text-muted-foreground">Nothing new.</p>}
        {mine.map((n, i) => (
          <div key={i} className="px-2 py-2 text-sm">
            <p>{n.text}</p>
            <p className="text-xs text-muted-foreground">{fmtDate(n.at)}</p>
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function GlobalSearch() {
  const { s } = useMe();
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  return (
    <form className="relative hidden md:block" onSubmit={(e) => {
      e.preventDefault();
      const p = getParcel(s, q);
      if (p) { navigate({ to: "/title/$parcelId", params: { parcelId: p.id } }); setQ(""); }
      else toast.error(`No parcel called "${q}"`);
    }}>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search parcel ID"
        className="h-9 w-64 rounded-lg border bg-card pl-3 pr-9 text-sm outline-none focus:ring-2 focus:ring-ring" />
      <Search className="pointer-events-none absolute right-3 top-2.5 size-4 text-muted-foreground" />
    </form>
  );
}

export function Shell({ title, children, full }: { title: string; children: ReactNode; full?: boolean }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const { ready, signedIn } = useChain();
  const { me } = useMe();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const navigate = useNavigate();
  const open = path.startsWith("/verify") || path.startsWith("/title/") || path.startsWith("/assumptions");
  useEffect(() => {
    if (!ready) return;
    if (!signedIn && !open) {
      navigate({ to: "/login", replace: true });
      return;
    }
    if (me.kind === "officer" && (path.startsWith("/parcels") || path.startsWith("/register") || path.startsWith("/identity"))) {
      navigate({ to: "/review", replace: true });
    } else if (me.kind === "citizen" && path.startsWith("/review")) {
      navigate({ to: "/map", replace: true });
    } else if (me.kind === "public" && (path.startsWith("/review") || path.startsWith("/parcels") || path.startsWith("/register") || path.startsWith("/identity"))) {
      navigate({ to: "/verify", replace: true });
    }
  }, [ready, signedIn, open, me.kind, path, navigate]);
  return (
    <div className="flex min-h-screen w-full">
      <aside className={cn("sticky top-0 hidden h-screen shrink-0 border-r bg-sidebar lg:block", collapsed ? "w-16" : "w-58")}>
        <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
      </aside>
      {mobile && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-foreground/30" onClick={() => setMobile(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-sidebar shadow-float">
            <button className="absolute right-3 top-4" onClick={() => setMobile(false)} aria-label="Close menu"><X className="size-4" /></button>
            <Sidebar collapsed={false} onNavigate={() => setMobile(false)} />
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-15 items-center gap-3 border-b bg-card px-4 lg:px-6">
          <button className="lg:hidden" onClick={() => setMobile(true)} aria-label="Open menu"><Menu className="size-5" /></button>
          <h1 className="flex-1 truncate text-lg font-semibold">{title}</h1>
          <GlobalSearch />
          {me.kind !== "public" && <Notifications />}
          <AccountSwitcher />
        </header>
        <main className={cn("flex-1", full ? "p-3 lg:p-6" : "p-4 lg:p-6")}>{children}</main>
      </div>
    </div>
  );
}
