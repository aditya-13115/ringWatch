import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Moon, Sun } from "lucide-react";

import Logo from "../components/Logo";
import CountUp from "../components/CountUp";
import EvidenceBoard from "../components/landing/EvidenceBoard";
import useTheme from "../hooks/useTheme";
import { HEADLINE } from "../constants";

const STATS = [
  { value: HEADLINE.accounts, label: "accounts screened" },
  { value: HEADLINE.flagged, label: "flagged for review" },
  { value: HEADLINE.ringsDetected, label: "rings detected" },
  { value: HEADLINE.ringRecall, decimals: 1, suffix: "%", label: "ring recall, test set" },
];

// A real sequence, so the steps are numbered.
const STEPS = [
  {
    title: "Link accounts",
    body: `Accounts that share a device, phone, card or address are joined into one graph: ${HEADLINE.graphLinks.toLocaleString("en-IN")} links across ${HEADLINE.accounts.toLocaleString("en-IN")} accounts.`,
  },
  {
    title: "Score accounts and rings",
    body: `A LightGBM and GraphSAGE ensemble ranks every account. A second model scores ${HEADLINE.ringCandidates} candidate rings.`,
  },
  {
    title: "Show the evidence",
    body: "Top model signals, shared details, the order and refund timeline, and missing dispute evidence, in one case file.",
  },
  {
    title: "Suggest a bounded action",
    body: "Fixed policy rules suggest hold, review, verify or monitor. A person decides, and every step is logged.",
  },
];

function ThemeButton() {
  const { isDark, toggle } = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Dark mode"}
      className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

const primaryBtn =
  "group inline-flex items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 text-sm font-bold uppercase tracking-[0.05em] text-primary-foreground shadow-sm transition-[transform,filter] hover:-translate-y-px hover:brightness-110 active:translate-y-0 active:scale-[0.98]";
const secondaryBtn =
  "inline-flex items-center justify-center rounded-md border border-border bg-card px-5 py-3 text-sm font-bold uppercase tracking-[0.05em] text-foreground shadow-sm transition-[transform,background-color] hover:-translate-y-px hover:bg-accent active:translate-y-0 active:scale-[0.98]";

export default function Landing() {
  const reduce = useReducedMotion();
  const rise = (delay) =>
    reduce
      ? {}
      : { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, delay, ease: [0.2, 0.7, 0.2, 1] } };

  return (
    <div className="board-texture min-h-dvh bg-background text-foreground">
      <header className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5 md:px-10">
        <Link to="/" className="rounded-md" aria-label="RingWatch home">
          <Logo size="md" animate />
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Site">
          <a href="#how-it-works" className="hidden rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground md:block">
            How it works
          </a>
          <Link to="/metrics" className="hidden rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground md:block">
            Metrics
          </Link>
          <Link to="/about" className="hidden rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground md:block">
            About
          </Link>
          <ThemeButton />
          <Link to="/dashboard" className="hidden rounded-md bg-foreground px-4 py-2 text-sm font-semibold text-background transition-opacity hover:opacity-90 sm:block">
            Open the queue
          </Link>
        </nav>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-16 pt-6 md:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16 lg:pb-24 lg:pt-12">
          <div>
            <motion.h1
              className="max-w-[15ch] text-balance text-[clamp(2.6rem,6vw,4.75rem)] font-extrabold leading-[0.95] tracking-[-0.01em] [font-stretch:72%]"
              {...(reduce
                ? {}
                : { initial: { opacity: 0, y: -6, scale: 1.03 }, animate: { opacity: 1, y: 0, scale: 1 }, transition: { duration: 0.7, ease: [0.2, 0.8, 0.2, 1] } })}
            >
              Find the refund-abuse rings hiding behind ordinary accounts.
            </motion.h1>

            <motion.p className="mt-6 max-w-[46ch] text-lg leading-relaxed text-muted-foreground" {...rise(0.2)}>
              RingWatch links accounts that share devices, phones, cards and addresses, scores every ring, and shows the
              investigator exactly why.
            </motion.p>

            <motion.div className="mt-8 flex flex-col gap-3 sm:flex-row" {...rise(0.32)}>
              <Link to="/dashboard" className={primaryBtn}>
                Open the queue
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <a href="#how-it-works" className={secondaryBtn}>
                How it works
              </a>
            </motion.div>

            <motion.dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-border pt-6 sm:grid-cols-4" {...rise(0.44)}>
              {STATS.map((s) => (
                <div key={s.label} className="flex flex-col-reverse justify-end">
                  <dt className="mt-1 text-xs text-muted-foreground">{s.label}</dt>
                  <dd className="font-display text-[1.75rem] font-extrabold leading-none tabular-nums [font-stretch:78%]">
                    <CountUp value={s.value} decimals={s.decimals ?? 0} suffix={s.suffix ?? ""} duration={1.1} />
                  </dd>
                </div>
              ))}
            </motion.dl>
          </div>

          <EvidenceBoard />
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-6 border-t border-border bg-card/60">
          <div className="mx-auto max-w-7xl px-5 py-16 md:px-10 lg:py-20">
            <h2 className="max-w-[22ch] text-[clamp(1.9rem,3.6vw,2.75rem)] font-extrabold leading-none">
              From shared details to a case file a person can act on
            </h2>
            <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, i) => (
                <li key={step.title} className="relative rounded-md border border-border bg-card p-5 shadow-sm">
                  <span className="stamp text-primary" aria-hidden="true">
                    Step {i + 1}
                  </span>
                  <h3 className="mt-4 text-lg font-bold leading-tight">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
                </li>
              ))}
            </ol>
            <p className="mt-8 max-w-[70ch] text-sm text-muted-foreground">
              Trained and evaluated on synthetic data. RingWatch is defense-only: it ranks cases for a human to review and
              never blocks a customer or refund on its own.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-8 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between md:px-10">
          <Logo size="sm" />
          <nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Footer">
            <Link to="/dashboard" className="hover:text-foreground">Queue</Link>
            <Link to="/rings" className="hover:text-foreground">Rings</Link>
            <Link to="/metrics" className="hover:text-foreground">Metrics</Link>
            <Link to="/about" className="hover:text-foreground">About</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
