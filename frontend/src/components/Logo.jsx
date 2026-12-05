// RingWatch "Linked ring" mark: six accounts joined into a closed ring, one
// flagged. With `animate`, nodes pop in, the links draw, and the flagged
// node pings once (CSS in index.css; reduced motion shows the final frame).

const SIZES = {
  sm: "h-7 w-7",
  md: "h-8 w-8",
  lg: "h-14 w-14",
  xl: "h-24 w-24",
};

const NODES = [
  { cx: 32, cy: 11, dl: "0s" },
  { cx: 50.2, cy: 42.5, dl: "0.12s" },
  { cx: 32, cy: 53, dl: "0.18s" },
  { cx: 13.8, cy: 42.5, dl: "0.24s" },
  { cx: 13.8, cy: 21.5, dl: "0.3s" },
];
const FLAGGED = { cx: 50.2, cy: 21.5 };

export function LogoMark({ className = "h-8 w-8", animate = false, title }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`rw-logo shrink-0 text-foreground ${animate ? "is-playing" : ""} ${className}`}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <path
        className="rw-draw"
        d="M32 11 L50.2 21.5 L50.2 42.5 L32 53 L13.8 42.5 L13.8 21.5 Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinejoin="round"
        pathLength="1"
        style={{ "--dl": "0.35s", "--d": "1s" }}
      />
      <path
        className="rw-draw"
        d="M13.8 21.5 L50.2 42.5"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.45"
        strokeWidth="2.2"
        strokeLinecap="round"
        pathLength="1"
        style={{ "--dl": "1.1s", "--d": "0.5s" }}
      />
      {NODES.map((n) => (
        <circle key={`${n.cx}-${n.cy}`} className="rw-pop" cx={n.cx} cy={n.cy} r="5.2" fill="currentColor" style={{ "--dl": n.dl }} />
      ))}
      <circle
        className="rw-ping"
        cx={FLAGGED.cx}
        cy={FLAGGED.cy}
        r="5.4"
        fill="none"
        strokeWidth="2"
        style={{ "--dl": "1.45s", stroke: "hsl(var(--primary))" }}
      />
      {/* var() only resolves in CSS, so the token colour goes in style, not an attribute */}
      <circle className="rw-pop" cx={FLAGGED.cx} cy={FLAGGED.cy} r="5.8" style={{ "--dl": "0.06s", fill: "hsl(var(--primary))" }} />
    </svg>
  );
}

export default function Logo({ size = "md", showName = true, animate = false, className = "" }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark className={SIZES[size] || SIZES.md} animate={animate} title={showName ? undefined : "RingWatch"} />
      {showName && (
        <span className="font-display text-[1.15rem] font-extrabold leading-none tracking-[-0.01em] text-foreground [font-stretch:78%]">
          RingWatch
        </span>
      )}
    </span>
  );
}
