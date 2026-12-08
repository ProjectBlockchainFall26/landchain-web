// The public landing page: what LandChain is, why it exists, how it works and what's in it.
// Motion is GSAP (ScrollTrigger, SplitText, DrawSVG, ScrambleText). Everything is readable without it:
// with prefers-reduced-motion the page renders static, and only the hero waits for JS to fade in.
import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { useGSAP } from "@gsap/react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Check,
  EyeOff,
  FileBadge,
  KeyRound,
  LandPlot,
  Lock,
  Map as MapIcon,
  MessageSquare,
  Receipt,
  Search,
  ShieldCheck,
  Shapes,
  UserRound,
  Users,
} from "lucide-react";
import { API_URL } from "@/lib/landchain/chain/config";
import { cn } from "@/lib/utils";
import {
  ApprovePanel,
  IdentityPanel,
  RegisterPanel,
  SurveyPlan,
  TransferPanel,
  VerifyPanel,
} from "@/components/landing/visuals";

if (typeof window !== "undefined")
  gsap.registerPlugin(
    useGSAP,
    ScrollTrigger,
    SplitText,
    DrawSVGPlugin,
    ScrambleTextPlugin,
  );

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "LandChain Ghana · Land titles anyone can check" },
      {
        name: "description",
        content:
          "A land register for Ghana on a public blockchain: one boundary per plot, two keys to transfer a title, and a record anyone can verify in seconds.",
      },
      {
        property: "og:title",
        content: "LandChain Ghana · Land titles anyone can check",
      },
      {
        property: "og:description",
        content:
          "Register, transfer and verify land titles with the Lands Commission, on a public blockchain.",
      },
    ],
  }),
  component: Landing,
});

const MOTION = "(prefers-reduced-motion: no-preference)";

/* ================================================================== page */

function Landing() {
  return (
    <div className="min-h-screen overflow-x-clip bg-background text-foreground">
      <Nav />
      <main>
        <Hero />
        <Why />
        <HowItWorks />
        <Features />
        <OnChain />
        <Roles />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}

function Container({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("mx-auto w-full max-w-6xl px-5 sm:px-8", className)}>
      {children}
    </div>
  );
}

function Eyebrow({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "text-xs font-semibold uppercase tracking-[0.18em] text-primary",
        className,
      )}
    >
      {children}
    </p>
  );
}

/* ================================================================== nav */

function Nav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-300",
        scrolled
          ? "border-b bg-background/80 backdrop-blur-xl"
          : "border-b border-transparent",
      )}
    >
      <Container className="flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
            <LandPlot className="size-4" />
          </span>
          <span className="text-lg font-semibold tracking-tight">
            LandChain
          </span>
        </Link>
        <nav className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
          <a href="#why" className="hover:text-foreground">
            Why
          </a>
          <a href="#how" className="hover:text-foreground">
            How it works
          </a>
          <a href="#features" className="hover:text-foreground">
            Features
          </a>
          <a href="#trust" className="hover:text-foreground">
            On chain
          </a>
        </nav>
        <div className="flex items-center gap-2">
          <Link
            to="/login"
            className="hidden rounded-lg px-3 py-2 text-sm font-medium hover:bg-secondary sm:block"
          >
            Sign in
          </Link>
          <Link
            to="/map"
            className="group flex items-center gap-1.5 rounded-lg bg-foreground px-3.5 py-2 text-sm font-medium text-background"
          >
            Open the app
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </Container>
    </header>
  );
}

/* ================================================================== hero */

interface Stats {
  registered_titles: number;
  applications_pending: number;
  completed_transfers: number;
  title_holders: number;
  block: number;
}

function useStats() {
  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => {
    if (!API_URL) return;
    let live = true;
    fetch(`${API_URL}/api/v1/stats`, {
      headers: { Accept: "application/json" },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && d && setStats(d))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return stats;
}

function Hero() {
  const root = useRef<HTMLElement>(null);
  const stats = useStats();

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(
        { motion: MOTION, reduce: "(prefers-reduced-motion: reduce)" },
        (ctx) => {
          gsap.set(root.current, { autoAlpha: 1 });
          if (!ctx.conditions?.["motion"]) return;

          SplitText.create(".lc-hero-title", {
            type: "lines,words",
            mask: "lines",
            autoSplit: true,
            onSplit: (self) =>
              gsap.from(self.words, {
                yPercent: 115,
                duration: 1.1,
                ease: "expo.out",
                stagger: 0.045,
                delay: 0.1,
              }),
          });
          const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
          tl.from(
            ".lc-hero-fade",
            { y: 24, autoAlpha: 0, duration: 0.9, stagger: 0.1 },
            0.45,
          )
            .from(
              ".lc-plan",
              { y: 40, autoAlpha: 0, scale: 0.97, duration: 1.2 },
              0.2,
            )
            .from(
              ".lc-contour",
              {
                drawSVG: 0,
                duration: 1.8,
                stagger: 0.08,
                ease: "power2.inOut",
              },
              0.4,
            )
            .from(
              ".lc-road",
              { drawSVG: 0, duration: 1.6, ease: "power2.inOut" },
              0.6,
            )
            .from(".lc-road-dash", { autoAlpha: 0, duration: 0.8 }, 1.8)
            .from(
              ".lc-parcel-line",
              { drawSVG: 0, duration: 1, stagger: 0.12, ease: "power2.inOut" },
              0.9,
            )
            .from(
              ".lc-parcel-fill",
              { autoAlpha: 0, duration: 0.8, stagger: 0.12 },
              1.3,
            )
            .from(
              ".lc-parcel-label",
              { autoAlpha: 0, y: 6, duration: 0.5, stagger: 0.08 },
              1.6,
            )
            .from(
              ".lc-pillar",
              {
                scale: 0,
                transformOrigin: "50% 50%",
                duration: 0.5,
                stagger: 0.1,
                ease: "back.out(3)",
              },
              1.9,
            )
            .from(".lc-legend", { autoAlpha: 0, duration: 0.6 }, 2)
            .from(
              ".lc-title-card",
              {
                y: 40,
                autoAlpha: 0,
                rotate: -3,
                duration: 1,
                ease: "expo.out",
              },
              2.1,
            )
            .to(
              ".lc-hash",
              {
                duration: 1.4,
                scrambleText: {
                  text: "0x9f2c41…be41a",
                  chars: "0123456789abcdef",
                  speed: 0.6,
                },
              },
              2.3,
            )
            .from(
              ".lc-match",
              {
                scale: 0.6,
                autoAlpha: 0,
                duration: 0.5,
                ease: "back.out(2.5)",
              },
              3.5,
            )
            .from(
              ".lc-chip",
              { y: -16, autoAlpha: 0, duration: 0.8, ease: "expo.out" },
              2.6,
            );

          gsap.to(".lc-title-card", {
            y: -10,
            duration: 3,
            ease: "sine.inOut",
            yoyo: true,
            repeat: -1,
            delay: 3.2,
          });
          gsap.to(".lc-chip", {
            y: 8,
            duration: 3.6,
            ease: "sine.inOut",
            yoyo: true,
            repeat: -1,
            delay: 3.4,
          });
          gsap.to(".lc-plan-wrap", {
            yPercent: 8,
            ease: "none",
            scrollTrigger: {
              trigger: root.current,
              start: "top top",
              end: "bottom top",
              scrub: true,
            },
          });
        },
      );
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      className="relative pt-28 sm:pt-36"
      style={{ visibility: "hidden" }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[720px] bg-[radial-gradient(60%_60%_at_70%_20%,oklch(0.94_0.05_150/0.9),transparent_70%)]"
      />
      <Container className="grid items-center gap-14 lg:grid-cols-[1.02fr_1fr] lg:gap-10">
        <div>
          <div className="lc-hero-fade mb-6 inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-sm">
            <span className="relative flex size-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-ok opacity-60" />
              <span className="relative size-2 rounded-full bg-ok" />
            </span>
            Live pilot in Berekuso, Eastern Region
          </div>
          <h1 className="lc-hero-title font-display text-[clamp(2.9rem,6.6vw,5.4rem)] leading-[0.98] tracking-tight">
            Land titles you can <em className="text-primary">check</em>, not
            just trust.
          </h1>
          <p className="lc-hero-fade mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
            LandChain is a land register for Ghana's Lands Commission. Every
            parcel's boundary, owners and status live on a public blockchain, so
            a plot can't be registered twice and anyone can verify a title in
            seconds.
          </p>
          <div className="lc-hero-fade mt-8 flex flex-wrap gap-3">
            <Link
              to="/map"
              className="group inline-flex h-12 items-center gap-2 rounded-xl bg-primary px-6 font-medium text-primary-foreground shadow-[0_12px_30px_-12px_var(--primary)] transition hover:brightness-110"
            >
              Explore the land map
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              to="/verify"
              className="inline-flex h-12 items-center gap-2 rounded-xl border bg-card px-6 font-medium transition hover:bg-secondary"
            >
              <Search className="size-4" />
              Verify a title
            </Link>
          </div>
          <StatsStrip stats={stats} />
        </div>

        <div className="lc-plan-wrap relative">
          <div className="lc-plan relative rounded-[28px] border bg-card/60 p-2 shadow-[0_50px_100px_-40px_oklch(0.3_0.06_150/0.45)] backdrop-blur">
            <SurveyPlan className="w-full" />
          </div>
          <div className="lc-title-card absolute -bottom-8 left-2 w-[78%] max-w-[330px] rounded-2xl border bg-card/95 p-4 shadow-[0_30px_60px_-25px_oklch(0.25_0.05_150/0.45)] backdrop-blur sm:-left-8">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-semibold">
                <LandPlot className="size-4 text-primary" />
                GA-BRK-0003
              </span>
              <span className="rounded-full bg-ok-soft px-2 py-0.5 text-[11px] font-medium text-ok">
                Registered
              </span>
            </div>
            <div className="mt-2 text-xs text-muted-foreground">
              Owner{" "}
              <span className="font-mono text-foreground">GH-9f225659</span> ·
              Title #3
            </div>
            <div className="mt-3 flex items-center justify-between rounded-lg bg-secondary px-3 py-2">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Record hash
                </div>
                <div className="lc-hash font-mono text-xs">0x9f2c41…be41a</div>
              </div>
              <span className="lc-match flex items-center gap-1 text-xs font-medium text-ok">
                <Check className="size-3.5" strokeWidth={3} />
                matches
              </span>
            </div>
          </div>
          <div className="lc-chip absolute -top-4 right-3 flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-xs font-medium shadow-lg sm:-right-4">
            <KeyRound className="size-3.5 text-primary" />
            Transfer approved · 2 of 2 keys
          </div>
        </div>
      </Container>
    </section>
  );
}

function StatsStrip({ stats }: { stats: Stats | null }) {
  const ref = useRef<HTMLDListElement>(null);
  useGSAP(
    () => {
      if (!stats) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION, () => {
        gsap.from(ref.current, { autoAlpha: 0, y: 12, duration: 0.6 });
        ref.current
          ?.querySelectorAll<HTMLElement>("[data-count]")
          .forEach((el) => {
            const o = { v: 0 };
            gsap.to(o, {
              v: Number(el.dataset["count"]),
              duration: 1.6,
              ease: "power2.out",
              onUpdate: () => {
                el.textContent = Math.round(o.v).toLocaleString();
              },
            });
          });
      });
    },
    { dependencies: [stats], scope: ref },
  );
  if (!stats) return <div className="mt-12 h-[60px]" />;
  const items: [number, string][] = [
    [stats.registered_titles, "titles on chain"],
    [stats.title_holders, "title holders"],
    [stats.completed_transfers, "transfers recorded"],
    [stats.block, "latest block"],
  ];
  return (
    <dl
      ref={ref}
      className="mt-12 grid max-w-xl grid-cols-2 gap-x-6 gap-y-4 border-t pt-6 sm:grid-cols-4"
    >
      {items.map(([n, label]) => (
        <div key={label}>
          <dd className="font-display text-3xl tabular-nums" data-count={n}>
            {n.toLocaleString()}
          </dd>
          <dt className="mt-0.5 text-xs text-muted-foreground">{label}</dt>
        </div>
      ))}
    </dl>
  );
}

/* ================================================================== why */

function Why() {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION, () => {
        SplitText.create(".lc-why-text", {
          type: "words",
          autoSplit: true,
          onSplit: (self) =>
            gsap.fromTo(
              self.words,
              { opacity: 0.12 },
              {
                opacity: 1,
                stagger: 0.1,
                ease: "none",
                scrollTrigger: {
                  trigger: ".lc-why-text",
                  start: "top 78%",
                  end: "bottom 50%",
                  scrub: true,
                },
              },
            ),
        });
        gsap.from(".lc-pillar-card", {
          y: 50,
          autoAlpha: 0,
          duration: 0.9,
          stagger: 0.12,
          ease: "power3.out",
          scrollTrigger: { trigger: ".lc-pillars", start: "top 82%" },
        });
      });
    },
    { scope: root },
  );

  const pillars = [
    {
      icon: Shapes,
      title: "One boundary per plot",
      text: "Each application is checked against every registered boundary. An overlap is caught before it becomes a dispute, and the same boundary can't be registered twice.",
    },
    {
      icon: KeyRound,
      title: "Two keys to transfer",
      text: "A title moves only when the owner asks and the Lands Commission registrar approves. Neither side can do it alone, and every move is recorded.",
    },
    {
      icon: Search,
      title: "Open to anyone",
      text: "Buyers, banks and neighbours can look up any parcel by its ID and see its owners and status. No account, no office visit.",
    },
  ];
  return (
    <section id="why" ref={root} className="scroll-mt-20 pt-40 pb-28 sm:pt-48">
      <Container>
        <Eyebrow>Why LandChain</Eyebrow>
        <p className="lc-why-text mt-6 max-w-5xl font-display text-[clamp(1.9rem,4.2vw,3.5rem)] leading-[1.12] tracking-tight">
          Buying land shouldn't be a gamble. Today a plot can be sold to more
          than one buyer, paper files go missing and boundaries creep onto a
          neighbour's land.{" "}
          <span className="text-primary">
            LandChain gives every parcel one public record
          </span>{" "}
          of its boundary and owners, and it changes only when the owner and the
          Lands Commission both agree.
        </p>
        <div className="lc-pillars mt-20 grid gap-5 md:grid-cols-3">
          {pillars.map(({ icon: Icon, title, text }) => (
            <div
              key={title}
              className="lc-pillar-card group rounded-2xl border bg-card p-7 transition-shadow hover:shadow-[0_30px_60px_-35px_oklch(0.3_0.05_150/0.4)]"
            >
              <span className="grid size-11 place-items-center rounded-xl bg-accent text-primary transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                <Icon className="size-5" />
              </span>
              <h3 className="mt-6 text-lg font-semibold">{title}</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">
                {text}
              </p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

/* ================================================================== how it works */

const STEPS = [
  {
    title: "Verify who you are",
    text: "Link your Ghana Card. The number is sealed into a private record; only its fingerprint is public. An identity officer confirms it.",
    panel: IdentityPanel,
  },
  {
    title: "Apply to register",
    text: "Upload the surveyor's coordinates, your site plan and indenture. LandChain checks the boundary against every registered parcel.",
    panel: RegisterPanel,
  },
  {
    title: "The Lands Commission approves",
    text: "Once the fees are recorded, the registrar approves and a title certificate is minted to you as an ERC-721 token.",
    panel: ApprovePanel,
  },
  {
    title: "Transfer when you sell",
    text: "Agree the sale, then ask for a transfer to the buyer's public ID. The registrar approves and the title moves to them.",
    panel: TransferPanel,
  },
  {
    title: "Anyone can verify",
    text: "Search a parcel ID to see its status and owner history, and check that its record still matches the blockchain.",
    panel: VerifyPanel,
  },
];

function HowItWorks() {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(`(min-width: 1024px) and ${MOTION}`, () => {
        const panels = gsap.utils.toArray<HTMLElement>(".lc-step-panel");
        gsap.set(panels.slice(1), { autoAlpha: 0, yPercent: 12, scale: 0.96 });
        const tl = gsap.timeline({
          defaults: { ease: "power2.inOut", duration: 1 },
          scrollTrigger: {
            trigger: ".lc-how-pin",
            start: "top top",
            end: `+=${(STEPS.length - 1) * 75}%`,
            pin: true,
            scrub: 0.7,
            snap: {
              snapTo: 1 / (STEPS.length - 1),
              duration: { min: 0.2, max: 0.5 },
              ease: "power1.inOut",
            },
            onUpdate: (self) =>
              setActive(Math.round(self.progress * (STEPS.length - 1))),
          },
        });
        panels.slice(1).forEach((p, i) => {
          tl.to(panels[i]!, { autoAlpha: 0, yPercent: -12, scale: 0.96 }, i).to(
            p,
            { autoAlpha: 1, yPercent: 0, scale: 1 },
            i,
          );
        });
        tl.fromTo(
          ".lc-how-bar",
          { scaleY: 0 },
          { scaleY: 1, ease: "none", duration: STEPS.length - 1 },
          0,
        );
        return () => setActive(0);
      });
      mm.add(`(max-width: 1023px) and ${MOTION}`, () => {
        gsap.utils
          .toArray<HTMLElement>(".lc-step-mobile")
          .forEach((el) =>
            gsap.from(el, {
              y: 50,
              autoAlpha: 0,
              duration: 0.8,
              ease: "power3.out",
              scrollTrigger: { trigger: el, start: "top 85%" },
            }),
          );
      });
    },
    { scope: root },
  );

  return (
    <section id="how" ref={root} className="scroll-mt-16 bg-secondary/60">
      <Container className="pt-28 sm:pt-36">
        <div className="max-w-2xl">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="mt-4 font-display text-[clamp(2.3rem,4.6vw,3.8rem)] leading-[1.04] tracking-tight">
            From survey pillars to a title you can prove.
          </h2>
        </div>
      </Container>
      <div className="lc-how-pin flex items-center py-14 lg:min-h-screen">
        <Container>
          <div className="grid gap-14 lg:grid-cols-[0.9fr_1fr] lg:gap-20">
            <ol className="relative space-y-2 lg:pl-8">
              <span
                aria-hidden
                className="absolute left-0 top-2 bottom-2 hidden w-px bg-border lg:block"
              />
              <span
                aria-hidden
                className="lc-how-bar absolute left-0 top-2 bottom-2 hidden w-px origin-top bg-primary lg:block"
              />
              {STEPS.map((s, i) => {
                const Panel = s.panel;
                return (
                  <li key={s.title} className="lc-step-mobile">
                    <div
                      className={cn(
                        "rounded-2xl p-4 transition-all duration-500 lg:p-5",
                        i === active
                          ? "lg:bg-card lg:shadow-sm"
                          : "lg:opacity-40",
                      )}
                    >
                      <div className="flex items-baseline gap-4">
                        <span
                          className={cn(
                            "font-mono text-sm transition-colors",
                            i === active
                              ? "text-primary"
                              : "text-muted-foreground",
                          )}
                        >
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <div>
                          <h3 className="text-xl font-semibold">{s.title}</h3>
                          <div
                            className={cn(
                              "grid transition-[grid-template-rows] duration-500 ease-out",
                              i === active
                                ? "lg:grid-rows-[1fr]"
                                : "lg:grid-rows-[0fr]",
                            )}
                          >
                            <p className="overflow-hidden pt-2 leading-relaxed text-muted-foreground">
                              {s.text}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="mt-4 mb-8 lg:hidden">
                      <Panel />
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className="relative hidden lg:block">
              <div className="relative mx-auto aspect-[4/4.4] max-w-md">
                {STEPS.map(({ panel: Panel, title }, i) => (
                  <div
                    key={title}
                    className={cn(
                      "lc-step-panel absolute inset-0 flex items-center",
                      i > 0 && "invisible",
                    )}
                  >
                    <Panel />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Container>
      </div>
    </section>
  );
}

/* ================================================================== features */

const FEATURES = [
  {
    icon: MapIcon,
    title: "A live land map",
    text: "Every registered, pending and transferring parcel on one map, with satellite and survey views.",
    wide: true,
  },
  {
    icon: Shapes,
    title: "Boundary overlap check",
    text: "Draw or upload corner pillars; overlaps with registered land are flagged before you apply.",
  },
  {
    icon: FileBadge,
    title: "Title certificates",
    text: "Each approved title is an ERC-721 token, with a printable certificate and its full owner history.",
  },
  {
    icon: Lock,
    title: "Private document vault",
    text: "Site plans and indentures stay private. Their fingerprints are sealed into the parcel's record.",
  },
  {
    icon: Receipt,
    title: "Fees and statement of costs",
    text: "Registration and transfer fees recorded against the parcel, with a statement you can download.",
    wide: true,
  },
  {
    icon: Activity,
    title: "Public activity log",
    text: "Every transaction with its block and time: who asked, who approved, what changed.",
  },
  {
    icon: MessageSquare,
    title: "Enquiries to owners",
    text: "Ask a title holder about their land without seeing their phone number or email.",
    wide: true,
  },
  {
    icon: EyeOff,
    title: "Private by design",
    text: "Names, contacts and files never go on chain. People appear as public IDs like GH-9f225659.",
    wide: true,
  },
];

function Features() {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION, () => {
        gsap.from(".lc-feat-head > *", {
          y: 30,
          autoAlpha: 0,
          duration: 0.8,
          stagger: 0.1,
          ease: "power3.out",
          scrollTrigger: { trigger: ".lc-feat-head", start: "top 80%" },
        });
        ScrollTrigger.batch(".lc-feat", {
          start: "top 88%",
          once: true,
          onEnter: (els) =>
            gsap.from(els, {
              y: 60,
              autoAlpha: 0,
              rotateX: -12,
              transformOrigin: "50% 100%",
              duration: 0.9,
              stagger: 0.08,
              ease: "power3.out",
            }),
        });
      });
    },
    { scope: root },
  );

  return (
    <section id="features" ref={root} className="scroll-mt-16 py-28 sm:py-36">
      <Container>
        <div className="lc-feat-head flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <Eyebrow>Features</Eyebrow>
            <h2 className="mt-4 font-display text-[clamp(2.3rem,4.6vw,3.8rem)] leading-[1.04] tracking-tight">
              Everything a land office does, in the open.
            </h2>
          </div>
          <p className="max-w-sm text-muted-foreground">
            For landowners, the Lands Commission, and anyone who needs to know
            who owns a plot.
          </p>
        </div>
        <div className="mt-14 grid gap-4 [perspective:1200px] sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, text, wide }) => (
            <div
              key={title}
              className={cn(
                "lc-feat group relative overflow-hidden rounded-2xl border bg-card p-6 transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-[0_30px_60px_-35px_oklch(0.3_0.05_150/0.45)]",
                wide && "lg:col-span-2",
              )}
            >
              <div
                aria-hidden
                className="pointer-events-none absolute -right-12 -top-12 size-36 rounded-full bg-accent opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
              />
              <Icon
                className="relative size-6 text-primary"
                strokeWidth={1.6}
              />
              <h3 className="relative mt-8 font-semibold">{title}</h3>
              <p className="relative mt-2 text-sm leading-relaxed text-muted-foreground">
                {text}
              </p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

/* ================================================================== on chain vs off chain */

function OnChain() {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION, () => {
        const tl = gsap.timeline({
          scrollTrigger: { trigger: root.current, start: "top 65%" },
          defaults: { ease: "power3.out" },
        });
        tl.from(".lc-trust-head > *", {
          y: 30,
          autoAlpha: 0,
          duration: 0.8,
          stagger: 0.1,
        })
          .from(
            ".lc-col-left li",
            { x: -30, autoAlpha: 0, duration: 0.6, stagger: 0.07 },
            0.3,
          )
          .from(
            ".lc-col-right li",
            { x: 30, autoAlpha: 0, duration: 0.6, stagger: 0.07 },
            0.3,
          )
          .from(
            ".lc-seal",
            { scale: 0.6, autoAlpha: 0, duration: 0.9, ease: "back.out(1.8)" },
            0.5,
          )
          .to(
            ".lc-seal-hash",
            {
              duration: 1.6,
              scrambleText: {
                text: "0xc4a4d797…8615",
                chars: "0123456789abcdef",
                speed: 0.5,
              },
            },
            0.8,
          )
          .from(".lc-seal-ok", { autoAlpha: 0, y: 8, duration: 0.5 }, 2.3);
        gsap.to(".lc-seal-ring", {
          rotate: 360,
          duration: 40,
          ease: "none",
          repeat: -1,
        });
      });
    },
    { scope: root },
  );

  const onChain = [
    "Parcel ID",
    "GPS boundary (corner pillars)",
    "Every owner, oldest first",
    "Status: pending, registered, transferring",
    "One record hash",
  ];
  const offChain = [
    "Names, phone numbers and emails",
    "Site plans, indentures and other files",
    "Region, plan number, GhanaPost address, area",
    "Fees and receipt numbers",
    "Reasons for a refusal",
  ];
  return (
    <section
      id="trust"
      ref={root}
      className="scroll-mt-16 bg-[oklch(0.23_0.045_155)] py-28 text-[oklch(0.96_0.01_150)] sm:py-36"
    >
      <Container>
        <div className="lc-trust-head max-w-3xl">
          <Eyebrow className="text-[var(--draw)]">On chain, and off it</Eyebrow>
          <h2 className="mt-4 font-display text-[clamp(2.3rem,4.6vw,3.8rem)] leading-[1.04] tracking-tight">
            Public where it should be. Private where it must be.
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-[oklch(0.82_0.03_150)]">
            The blockchain holds only what proves ownership. Everything personal
            stays with the Lands Commission, sealed by a hash: change one
            character of the record and it no longer matches.
          </p>
        </div>
        <div className="mt-16 grid items-center gap-10 lg:grid-cols-[1fr_auto_1fr]">
          <TrustCol
            className="lc-col-left"
            title="On the blockchain"
            icon={ShieldCheck}
            items={onChain}
          />
          <div className="lc-seal relative mx-auto grid size-56 place-items-center">
            <svg
              viewBox="0 0 200 200"
              className="lc-seal-ring absolute inset-0 size-full"
            >
              <defs>
                <path
                  id="lc-ring"
                  d="M100,100 m-82,0 a82,82 0 1,1 164,0 a82,82 0 1,1 -164,0"
                />
              </defs>
              <text
                fontSize="10.5"
                letterSpacing="3"
                fill="oklch(0.85 0.17 95 / 0.8)"
                fontFamily="JetBrains Mono, monospace"
              >
                <textPath href="#lc-ring">
                  RECORD HASH · KECCAK-256 · RECORD HASH · KECCAK-256 ·
                </textPath>
              </text>
            </svg>
            <div className="grid size-36 place-items-center rounded-full border border-[oklch(0.85_0.17_95/0.4)] bg-[oklch(0.28_0.05_155)] text-center">
              <div>
                <Lock className="mx-auto size-5 text-[var(--draw)]" />
                <div className="lc-seal-hash mt-2 font-mono text-[11px]">
                  0xc4a4d797…8615
                </div>
                <div className="lc-seal-ok mt-1.5 flex items-center justify-center gap-1 text-xs font-medium text-[oklch(0.8_0.15_150)]">
                  <Check className="size-3.5" strokeWidth={3} />
                  matches
                </div>
              </div>
            </div>
          </div>
          <TrustCol
            className="lc-col-right"
            title="With the Lands Commission"
            icon={Building2}
            items={offChain}
          />
        </div>
      </Container>
    </section>
  );
}

function TrustCol({
  title,
  icon: Icon,
  items,
  className,
}: {
  title: string;
  icon: typeof Lock;
  items: string[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-white/10 bg-white/[0.04] p-7",
        className,
      )}
    >
      <div className="flex items-center gap-2.5 font-semibold">
        <Icon className="size-5 text-[var(--draw)]" />
        {title}
      </div>
      <ul className="mt-6 space-y-3.5">
        {items.map((it) => (
          <li
            key={it}
            className="flex items-start gap-3 text-[oklch(0.86_0.02_150)]"
          >
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-[var(--draw)]" />
            {it}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ================================================================== roles */

function Roles() {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION, () => {
        gsap.from(".lc-role", {
          y: 50,
          autoAlpha: 0,
          duration: 0.9,
          stagger: 0.12,
          ease: "power3.out",
          scrollTrigger: { trigger: ".lc-roles", start: "top 80%" },
        });
      });
    },
    { scope: root },
  );
  const roles = [
    {
      icon: UserRound,
      who: "Landowners",
      lines: [
        "Verify your identity once",
        "Register land you already own",
        "Sell through a recorded transfer",
        "Keep your documents in one vault",
      ],
    },
    {
      icon: Building2,
      who: "The Lands Commission",
      lines: [
        "One review queue for every request",
        "Check boundaries, documents and fees",
        "Approve or refuse with a reason",
        "Every decision is logged",
      ],
    },
    {
      icon: Users,
      who: "Buyers, banks and the public",
      lines: [
        "Look up any parcel by ID",
        "See owners and open transfers",
        "Check the record hasn't changed",
        "Ask the owner a question",
      ],
    },
  ];
  return (
    <section ref={root} className="py-28 sm:py-36">
      <Container>
        <div className="max-w-2xl">
          <Eyebrow>Who it's for</Eyebrow>
          <h2 className="mt-4 font-display text-[clamp(2.3rem,4.6vw,3.8rem)] leading-[1.04] tracking-tight">
            One register, three ways in.
          </h2>
        </div>
        <div className="lc-roles mt-14 grid gap-5 md:grid-cols-3">
          {roles.map(({ icon: Icon, who, lines }) => (
            <div key={who} className="lc-role rounded-2xl border bg-card p-7">
              <Icon className="size-6 text-primary" strokeWidth={1.6} />
              <h3 className="mt-6 text-xl font-semibold">{who}</h3>
              <ul className="mt-5 space-y-3">
                {lines.map((l) => (
                  <li
                    key={l}
                    className="flex items-start gap-2.5 text-muted-foreground"
                  >
                    <Check className="mt-1 size-4 shrink-0 text-ok" />
                    {l}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

/* ================================================================== final CTA + footer */

function FinalCta() {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION, () => {
        SplitText.create(".lc-cta-title", {
          type: "lines,words",
          mask: "lines",
          autoSplit: true,
          onSplit: (self) =>
            gsap.from(self.words, {
              yPercent: 110,
              duration: 1,
              stagger: 0.05,
              ease: "expo.out",
              scrollTrigger: { trigger: root.current, start: "top 70%" },
            }),
        });
        gsap.from(".lc-cta-fade", {
          y: 20,
          autoAlpha: 0,
          duration: 0.8,
          stagger: 0.1,
          delay: 0.3,
          scrollTrigger: { trigger: root.current, start: "top 70%" },
        });
        gsap.to(".lc-cta-plot", {
          rotate: 8,
          yPercent: -10,
          ease: "none",
          scrollTrigger: {
            trigger: root.current,
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        });
      });
    },
    { scope: root },
  );
  return (
    <section ref={root} className="px-3 pb-3 sm:px-5 sm:pb-5">
      <div className="relative overflow-hidden rounded-[32px] bg-primary px-6 py-24 text-center text-primary-foreground sm:py-32">
        <svg
          aria-hidden
          viewBox="0 0 400 300"
          className="lc-cta-plot pointer-events-none absolute -left-24 -top-16 w-[520px] opacity-[0.13]"
        >
          <polygon
            points="40,60 230,30 270,190 70,240"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
          <polygon
            points="230,30 380,50 390,170 270,190"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>
        <svg
          aria-hidden
          viewBox="0 0 400 300"
          className="lc-cta-plot pointer-events-none absolute -bottom-24 -right-20 w-[480px] opacity-[0.13]"
        >
          <polygon
            points="30,80 200,40 240,220 60,260"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
          <polygon
            points="200,40 360,70 370,210 240,220"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>
        <h2 className="lc-cta-title relative mx-auto max-w-3xl font-display text-[clamp(2.4rem,5.4vw,4.6rem)] leading-[1.02] tracking-tight">
          See the register for yourself.
        </h2>
        <p className="lc-cta-fade relative mx-auto mt-5 max-w-xl text-lg text-primary-foreground/80">
          Browse the map, check a title, or sign in with a demo account to
          register and transfer land.
        </p>
        <div className="lc-cta-fade relative mt-9 flex flex-wrap justify-center gap-3">
          <Link
            to="/map"
            className="group inline-flex h-12 items-center gap-2 rounded-xl bg-primary-foreground px-6 font-medium text-primary transition hover:brightness-95"
          >
            Open the land map
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <Link
            to="/login"
            className="inline-flex h-12 items-center gap-2 rounded-xl border border-primary-foreground/30 px-6 font-medium transition hover:bg-primary-foreground/10"
          >
            Sign in
            <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="py-10">
      <Container className="flex flex-col items-center justify-between gap-4 text-sm text-muted-foreground sm:flex-row">
        <div className="flex items-center gap-2">
          <LandPlot className="size-4 text-primary" />
          LandChain Ghana · a pilot land register
        </div>
        <nav className="flex gap-6">
          <Link to="/map" className="hover:text-foreground">
            Land map
          </Link>
          <Link to="/verify" className="hover:text-foreground">
            Verify a title
          </Link>
          <Link to="/login" className="hover:text-foreground">
            Sign in
          </Link>
          <Link to="/assumptions" className="hover:text-foreground">
            Assumptions
          </Link>
        </nav>
      </Container>
    </footer>
  );
}
