import { motion, useReducedMotion } from "framer-motion";

// Paper surface primitive: a white index card on the board (dark: a print
// in the darkroom). Shares Card's API (className + children, spreads
// ...rest) so every existing Card picks up the look with no per-site edits.
// Hover lift is opt-in for interactive cards only.
export default function GlassPanel({ className = "", children, hover = false, ...rest }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={`rounded-md border border-border bg-card text-card-foreground shadow-sm ${className}`}
      whileHover={hover && !reduce ? { y: -2 } : undefined}
      transition={{ type: "spring", stiffness: 320, damping: 28 }}
      {...rest}
    >
      {children}
    </motion.div>
  );
}
