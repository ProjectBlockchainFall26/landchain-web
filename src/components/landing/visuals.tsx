// Illustrations for the landing page: the survey-plan hero and one small panel per "how it works" step.
// Pure SVG + markup in the app's tokens, so they stay sharp and theme with the rest of LandChain.
import {
  ArrowRight,
  BadgeCheck,
  Check,
  FileBadge,
  Fingerprint,
  LandPlot,
  Search,
  ShieldCheck,
  Stamp,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";

/** Parcels on the hero's survey plan (SVG units, viewBox 0 0 560 460). */
export const HERO_PARCELS = [
  {
    id: "GA-BRK-0001",
    pts: [
      [70, 92],
      [210, 70],
      [232, 190],
      [92, 214],
    ],
  },
  {
    id: "GA-BRK-0002",
    pts: [
      [210, 70],
      [356, 58],
      [372, 168],
      [232, 190],
    ],
  },
  {
    id: "GA-BRK-0003",
    pts: [
      [232, 190],
      [372, 168],
      [398, 300],
      [262, 326],
    ],
    hero: true,
  },
  {
    id: "GA-BRK-0004",
    pts: [
      [92, 214],
      [232, 190],
      [262, 326],
      [118, 352],
    ],
  },
  {
    id: "GA-BRK-0005",
    pts: [
      [356, 58],
      [486, 74],
      [500, 196],
      [372, 168],
    ],
  },
  {
    id: "GA-BRK-0006",
    pts: [
      [372, 168],
      [500, 196],
      [478, 318],
      [398, 300],
    ],
  },
] as const;

type Pt = readonly [number, number];
const poly = (pts: readonly Pt[]) => pts.map((p) => p.join(",")).join(" ");
const centre = (pts: readonly Pt[]): Pt => [
  pts.reduce((a, p) => a + p[0], 0) / pts.length,
  pts.reduce((a, p) => a + p[1], 0) / pts.length,
];

export function SurveyPlan({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 560 460"
      className={className}
      role="img"
      aria-label="Survey plan with registered parcels in Berekuso"
    >
      <defs>
        <pattern
          id="lc-grid"
          width="28"
          height="28"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M28 0H0V28"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.07"
            strokeWidth="1"
          />
        </pattern>
        <linearGradient id="lc-fill" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="var(--primary)" stopOpacity="0.32" />
          <stop offset="1" stopColor="var(--primary)" stopOpacity="0.14" />
        </linearGradient>
      </defs>
      <rect width="560" height="460" rx="22" fill="var(--card)" />
      <rect
        width="560"
        height="460"
        rx="22"
        fill="url(#lc-grid)"
        className="text-foreground"
      />

      {/* terrain: contour lines, a stream and the road */}
      <g fill="none" strokeLinecap="round">
        {[0, 1, 2, 3, 4].map((i) => (
          <path
            key={i}
            className="lc-contour"
            stroke="var(--sat-2)"
            strokeOpacity={0.22}
            strokeWidth="1.2"
            d={`M-10 ${380 + i * 16} C 120 ${330 + i * 14}, 220 ${430 + i * 6}, 330 ${380 + i * 12} S 520 ${330 + i * 14}, 580 ${360 + i * 12}`}
          />
        ))}
        <path
          className="lc-contour"
          stroke="var(--map-water)"
          strokeWidth="5"
          strokeOpacity="0.7"
          d="M590 22 C 520 40, 540 120, 470 140 S 420 240, 520 250 S 600 300, 590 330"
        />
        <path
          className="lc-road"
          stroke="var(--map-road)"
          strokeWidth="14"
          d="M-10 270 C 60 250, 80 210, 150 240 S 300 420, 420 392 S 540 420, 580 410"
        />
        <path
          className="lc-road-dash"
          stroke="var(--warn)"
          strokeOpacity="0.35"
          strokeWidth="1.2"
          strokeDasharray="6 7"
          d="M-10 270 C 60 250, 80 210, 150 240 S 300 420, 420 392 S 540 420, 580 410"
        />
      </g>

      {/* parcels */}
      <g strokeLinejoin="round">
        {HERO_PARCELS.map((p) => (
          <g
            key={p.id}
            className="lc-parcel"
            data-hero={"hero" in p ? "1" : undefined}
          >
            <polygon
              points={poly(p.pts)}
              className="lc-parcel-fill"
              fill={"hero" in p ? "url(#lc-fill)" : "var(--map-field)"}
              fillOpacity={"hero" in p ? 1 : 0.55}
            />
            <polygon
              points={poly(p.pts)}
              className="lc-parcel-line"
              fill="none"
              stroke={"hero" in p ? "var(--primary)" : "var(--sat-3)"}
              strokeOpacity={"hero" in p ? 1 : 0.55}
              strokeWidth={"hero" in p ? 2.6 : 1.4}
            />
            <text
              x={centre(p.pts)[0]}
              y={centre(p.pts)[1] + 4}
              textAnchor="middle"
              className="lc-parcel-label"
              fontFamily="JetBrains Mono, monospace"
              fontSize="10.5"
              fontWeight={"hero" in p ? 600 : 500}
              fill={"hero" in p ? "var(--primary)" : "var(--sat-3)"}
              fillOpacity={"hero" in p ? 1 : 0.75}
            >
              {p.id}
            </text>
          </g>
        ))}
      </g>

      {/* corner pillars of the highlighted parcel */}
      <g>
        {HERO_PARCELS[2].pts.map(([x, y], i) => (
          <g
            key={i}
            className="lc-pillar"
            style={{ transformOrigin: `${x}px ${y}px` }}
          >
            <circle
              cx={x}
              cy={y}
              r="11"
              fill="var(--primary)"
              fillOpacity="0.14"
            />
            <circle
              cx={x}
              cy={y}
              r="5"
              fill="var(--card)"
              stroke="var(--primary)"
              strokeWidth="2.4"
            />
          </g>
        ))}
      </g>

      {/* north arrow + scale bar */}
      <g
        className="lc-legend"
        fill="var(--foreground)"
        fillOpacity="0.55"
        fontFamily="JetBrains Mono, monospace"
        fontSize="10"
      >
        <path d="M520 410 l8 -26 l8 26 l-8 -6 z" />
        <text x="528" y="426" textAnchor="middle">
          N
        </text>
        <rect x="26" y="420" width="80" height="4" rx="2" />
        <text x="26" y="440">
          0 — 100 m
        </text>
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ step panels */

function Frame({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative w-full rounded-2xl border bg-card p-6 shadow-[0_30px_60px_-30px_oklch(0.3_0.05_150/0.35)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

function Tick({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 text-sm">
      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-ok-soft text-ok">
        <Check className="size-3" strokeWidth={3} />
      </span>
      {children}
    </div>
  );
}

export function IdentityPanel() {
  return (
    <Frame>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Identity
        </span>
        <span className="rounded-full bg-ok-soft px-2.5 py-0.5 text-xs font-medium text-ok">
          Verified
        </span>
      </div>
      <div className="mt-5 rounded-xl bg-gradient-to-br from-[oklch(0.45_0.1_152)] to-[oklch(0.3_0.07_160)] p-5 text-primary-foreground">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-widest opacity-80">
          <span>Ghana Card</span>
          <Fingerprint className="size-4" />
        </div>
        <div className="mt-6 font-mono text-lg tracking-wider">
          GHA-•••••••••-•
        </div>
        <div className="mt-1 text-xs opacity-75">
          The number never leaves your browser in the clear
        </div>
      </div>
      <div className="mt-5 space-y-2.5">
        <Tick>Card number sealed into your identity record</Tick>
        <Tick>Checked by a Lands Commission identity officer</Tick>
        <Tick>
          Your public ID: <span className="font-mono text-xs">GH-9f225659</span>
        </Tick>
      </div>
    </Frame>
  );
}

export function RegisterPanel() {
  const pts: Pt[] = [
    [40, 30],
    [190, 18],
    [214, 128],
    [62, 150],
  ];
  return (
    <Frame>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          New application
        </span>
        <span className="font-mono text-xs text-muted-foreground">
          GA-BRK-0015
        </span>
      </div>
      <svg
        viewBox="0 0 250 170"
        className="mt-4 w-full rounded-xl bg-[var(--map-land)]"
      >
        <polygon
          points={poly(pts)}
          fill="var(--primary)"
          fillOpacity="0.16"
          stroke="var(--primary)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <polygon
          points="150,95 250,80 250,170 175,170"
          fill="var(--map-field)"
          stroke="var(--sat-3)"
          strokeOpacity="0.4"
        />
        {pts.map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="4.5"
            fill="var(--card)"
            stroke="var(--primary)"
            strokeWidth="2"
          />
        ))}
      </svg>
      <div className="mt-5 space-y-2.5">
        <Tick>4 corner pillars from the surveyor's file</Tick>
        <Tick>No overlap with any registered boundary</Tick>
        <Tick>Site plan and indenture in your private vault</Tick>
      </div>
    </Frame>
  );
}

export function ApprovePanel() {
  return (
    <Frame className="overflow-hidden">
      <div className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-[var(--draw)] opacity-25 blur-2xl" />
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        <FileBadge className="size-4" />
        Certificate of title
      </div>
      <div className="mt-5 rounded-xl border-2 border-dashed border-primary/30 p-5">
        <div className="font-display text-3xl leading-none">Title&nbsp;#12</div>
        <div className="mt-2 font-mono text-xs text-muted-foreground">
          ERC-721 token · TitleRegistry
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
          <div>
            <div className="text-xs text-muted-foreground">Parcel</div>
            <div className="font-mono">GA-BRK-0015</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Owner</div>
            <div className="font-mono">GH-9f225659</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Status</div>
            <div className="font-medium text-ok">Registered</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Fees</div>
            <div className="font-medium">Recorded</div>
          </div>
        </div>
      </div>
      <div className="lc-stamp absolute bottom-6 right-6 grid size-20 rotate-[-14deg] place-items-center rounded-full border-[3px] border-primary/70 text-center text-[9px] font-bold uppercase leading-tight tracking-wider text-primary/80">
        <Stamp className="size-4" />
        Lands
        <br />
        Commission
      </div>
    </Frame>
  );
}

export function TransferPanel() {
  return (
    <Frame>
      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Transfer of ownership
      </div>
      <div className="mt-6 flex items-center justify-between gap-3">
        {[
          ["Seller", "GH-9f225659"],
          ["Buyer", "GH-d6604a25"],
        ]
          .map(([who, id], i) => (
            <div
              key={id}
              className={cn(
                "flex-1 rounded-xl border p-4 text-center",
                i === 1 && "border-primary/40 bg-accent",
              )}
            >
              <div className="mx-auto grid size-10 place-items-center rounded-full bg-secondary">
                <User className="size-5 text-muted-foreground" />
              </div>
              <div className="mt-2 text-xs text-muted-foreground">{who}</div>
              <div className="font-mono text-xs">{id}</div>
            </div>
          ))
          .reduce<React.ReactNode[]>(
            (acc, el, i) =>
              i
                ? [
                    ...acc,
                    <ArrowRight
                      key="arrow"
                      className="size-5 shrink-0 text-primary"
                    />,
                    el,
                  ]
                : [el],
            [],
          )}
      </div>
      <div className="mt-6 space-y-2.5">
        <Tick>Owner asked to transfer GA-BRK-0003</Tick>
        <Tick>Transfer fee recorded</Tick>
        <Tick>Registrar approved: title moved to the buyer</Tick>
      </div>
      <p className="mt-4 rounded-lg bg-secondary px-3 py-2 text-xs text-muted-foreground">
        Neither side can move a title alone.
      </p>
    </Frame>
  );
}

export function VerifyPanel() {
  return (
    <Frame>
      <div className="flex h-11 items-center gap-2 rounded-xl border bg-background px-3">
        <Search className="size-4 text-muted-foreground" />
        <span className="font-mono text-sm">GA-BRK-0002</span>
        <span className="lc-caret ml-0.5 h-4 w-px bg-foreground" />
      </div>
      <div className="mt-5 rounded-xl border p-4">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 font-semibold">
            <LandPlot className="size-4 text-primary" />
            GA-BRK-0002
          </span>
          <span className="rounded-full bg-ok-soft px-2.5 py-0.5 text-xs font-medium text-ok">
            Registered
          </span>
        </div>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Owner</dt>
            <dd className="font-mono text-xs">GH-a6e02fa9</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Owners so far</dt>
            <dd>2</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Open transfer</dt>
            <dd>None</dd>
          </div>
        </dl>
      </div>
      <div className="mt-4 flex items-center gap-2 rounded-xl bg-ok-soft px-4 py-3 text-sm font-medium text-ok">
        <ShieldCheck className="size-4" />
        Record hash matches the blockchain
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
        <BadgeCheck className="size-3.5" />
        No account needed to check a title
      </p>
    </Frame>
  );
}
