import { TIERS } from "../constants";

// Risk tier as a rubber stamp (colour from the theme's tier tokens).
export default function Badge({ tier }) {
  const t = TIERS[tier] || TIERS.LOW;
  return <span className={`stamp ${t.stamp}`}>{t.label}</span>;
}
