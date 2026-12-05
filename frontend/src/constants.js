// Static product facts and shared palettes for the RingWatch UI.
// Centralized so About / Landing / Live Ops / Badge stay DRY and free of
// inline magic values. These describe the shipped V4 artifacts; they are
// display copy, not a live API source.

// Row counts of data/v4_realistic_30k/*.csv (checked 2026-12-05).
export const DATASET = {
  accounts: 30000,
  orders: 75985,
  refunds: 14366,
  disputes: 718,
  rings: 140,
  ringMembers: 1500,
};

export const MODEL = {
  name: "V4 Ensemble",
  detail: "Tuned LightGBM B + GNN",
  threshold: 0.68,
};

// Headline facts for the landing page, from the saved artifacts:
// queue total (/api/queue), ring candidates (/api/rings), ring_metrics.json.
export const HEADLINE = {
  accounts: 30000,
  flagged: 303,
  ringsDetected: 126,
  ringCandidates: 173,
  ringRecall: 90.9,
  graphLinks: 56213,
};

// Snapshot of the top ring candidate (GET /api/rings/RING-C0002), used to
// draw the landing-page evidence board without needing the API.
export const FEATURED_RING = {
  id: "RING-C0002",
  score: 99.7,
  members: 11,
  exposure: 62620,
  edgeCounts: { card: 12, device: 2, address: 2 },
  topMembers: [
    { id: "A005543", risk: 98.7 },
    { id: "A021600", risk: 97.1 },
    { id: "A025957", risk: 96.8 },
    { id: "A010415", risk: 96.6 },
    { id: "A002243", risk: 96.1 },
  ],
};

// Shared-identity edge types: the vocabulary the whole product is built on.
// Mid-tone colours that read on both the light board and the dark room;
// weights are the heuristic evidence strengths.
export const EDGE_TYPES = [
  { key: "shares_device", label: "Device", weight: 1.0, color: "#3b6fb6" },
  { key: "shares_phone", label: "Phone", weight: 1.0, color: "#c98a12" },
  { key: "shares_payment_instrument", label: "Payment", weight: 1.0, color: "#d6324a" },
  { key: "shares_address", label: "Address", weight: 0.7, color: "#2f8a6a" },
  { key: "shares_ip_prefix", label: "IP prefix", weight: 0.3, color: "#7d5bc4" },
  { key: "shares_coupon", label: "Coupon", weight: 0.2, color: "#c0508a" },
];

// Risk tiers: thread red / amber / ink blue / slate, as rubber stamps.
// `stamp` and `bar` read the theme tokens (both themes); `hex` is for
// charts that need a literal colour. Class strings are full literals so
// Tailwind's content scanner keeps them.
export const TIERS = {
  CRITICAL: {
    label: "Critical",
    hex: "#c8233a",
    stamp: "text-tier-critical",
    bar: "bg-tier-critical",
  },
  HIGH: {
    label: "High",
    hex: "#c76a12",
    stamp: "text-tier-high",
    bar: "bg-tier-high",
  },
  MEDIUM: {
    label: "Medium",
    hex: "#3b6fb6",
    stamp: "text-tier-medium",
    bar: "bg-tier-medium",
  },
  LOW: {
    label: "Low",
    hex: "#6a737e",
    stamp: "text-tier-low",
    bar: "bg-tier-low",
  },
};

export const TIER_ORDER = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];

// Short labels for the policy engine's actions (full text stays in tooltips
// and the case file).
export const ACTION_SHORT = {
  "Soft-hold refund pending human approval": "Hold refund",
  "Route to human investigation/review": "Send to review",
  "Require step-up verification before processing refund": "Verify first",
  "Monitor — no immediate refund action": "Monitor",
};

// The detection -> decision pipeline (ordered). `icon` names resolve against
// lucide-react in the About stepper.
export const PIPELINE = [
  { title: "Synthetic dataset", detail: "30k accounts seeded with hidden abuse rings.", icon: "Database" },
  { title: "Cutoff-safe features", detail: "Behavioral features engineered without leaking post-cutoff signal.", icon: "Sliders" },
  { title: "Graph + communities", detail: "Shared-identity graph, Louvain community detection.", icon: "Share2" },
  { title: "V4 Ensemble ranking", detail: "Tuned LightGBM B + a GNN score every account.", icon: "Layers" },
  { title: "SHAP + evidence gaps", detail: "Per-account explanations and missing-evidence analysis.", icon: "Search" },
  { title: "AI investigator", detail: "A Groq LLM with tool calling drafts the case narrative.", icon: "Cpu" },
  { title: "Policy engine", detail: "Deterministic rules choose the bounded action — never the LLM.", icon: "Scale" },
  { title: "Human review + audit", detail: "Analysts confirm; every decision is logged.", icon: "ClipboardCheck" },
];

export const TECH_STACK = [
  "React",
  "Vite",
  "Tailwind",
  "FastAPI",
  "LightGBM",
  "GNN",
  "SHAP",
  "Groq",
  "Louvain",
];
