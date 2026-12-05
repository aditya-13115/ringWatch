import { EDGE_TYPES } from "../constants";

// Indian grouping for rupee amounts: 112010 -> "₹1,12,010".
export function inr(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "–";
  return `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

// 0.9936 -> "99.4%"
export function pct(value, digits = 1) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "–";
  return `${(n * 100).toFixed(digits)}%`;
}

// "shares_payment_instrument" -> "Shared payment"
export function edgeLabel(edgeType) {
  const t = EDGE_TYPES.find((e) => e.key === edgeType);
  if (t) return `Shared ${t.label.toLowerCase()}`;
  if (!edgeType) return "No strong link";
  return String(edgeType).replace(/^shares_/, "shared ").replaceAll("_", " ");
}

// SHAP feature names from both models ("A_distinct_phones",
// "B_distinct_phones") -> unique readable labels ("distinct phones").
export function readableSignals(features, limit = 3) {
  const seen = new Set();
  const out = [];
  for (const f of features || []) {
    const name = String(f?.feature ?? f ?? "")
      .replace(/^[AB]_/, "")
      .replaceAll("_", " ")
      .trim();
    if (name && !seen.has(name)) {
      seen.add(name);
      out.push(name);
    }
    if (out.length >= limit) break;
  }
  return out;
}

// "A_distinct_phones" -> { name: "distinct phones", model: "A" }.
// The prefix names the LightGBM model (A or B) that produced the feature.
export function splitFeature(feature) {
  const raw = String(feature ?? "");
  const m = raw.match(/^([AB])_(.+)$/);
  return {
    name: (m ? m[2] : raw).replaceAll("_", " "),
    model: m ? m[1] : null,
  };
}

// "total_refund_amount" -> "Total refund amount"
export function factLabel(key) {
  const s = String(key ?? "").replaceAll("_", " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}
