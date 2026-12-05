import { useLayoutEffect, useRef } from "react";

// Segmented control with a highlight that slides to the selected option.
// options: [{ value, label, count? }]. The highlight is positioned straight
// on the DOM node (no state), measured after every render.
export default function Segmented({ options, value, onChange, ariaLabel, className = "" }) {
  const groupRef = useRef(null);
  const indRef = useRef(null);

  useLayoutEffect(() => {
    const place = () => {
      const active = groupRef.current?.querySelector('[aria-pressed="true"]');
      const ind = indRef.current;
      if (!ind) return;
      if (!active) {
        ind.style.opacity = "0";
        return;
      }
      ind.style.opacity = "1";
      ind.style.width = `${active.offsetWidth}px`;
      ind.style.transform = `translateX(${active.offsetLeft}px)`;
    };
    place();
    window.addEventListener("resize", place);
    document.fonts?.ready.then(place);
    return () => window.removeEventListener("resize", place);
  });

  return (
    <div
      ref={groupRef}
      role="group"
      aria-label={ariaLabel}
      className={`relative inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-md border border-border bg-card p-[3px] shadow-sm ${className}`}
    >
      <span
        ref={indRef}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[3px] left-0 top-[3px] rounded-sm bg-foreground opacity-0 transition-[transform,width] duration-[400ms] ease-settle"
      />
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(opt.value)}
            className={[
              "relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.05em] transition-colors",
              selected ? "text-background" : "text-muted-foreground hover:text-foreground",
            ].join(" ")}
          >
            {opt.label}
            {opt.count != null && (
              <span className={`font-mono text-2xs tabular-nums ${selected ? "text-background/70" : "text-muted-foreground/80"}`}>{opt.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
