import { FEATURED_RING } from "../../constants";

// Landing-page evidence board for the top ring candidate. Member cards pin
// down, red thread links each one to the ring card, the shared-detail tags
// appear, then a "Flagged for review" stamp lands. Plays once (CSS in
// index.css); reduced motion shows the finished board.
//
// Positions are percentages of the 4:3 board. Threads use a 100 x 75 viewBox
// (y% * 0.75) so they stay undistorted at any width; text scales with the
// board through container-query units.

const CENTER = { x: 50, y: 42 };
const MEMBER_SLOTS = [
  { x: 19, y: 15, rot: -3 },
  { x: 81, y: 13, rot: 2.5 },
  { x: 15, y: 63, rot: 2 },
  { x: 85, y: 40, rot: -2.5 },
  { x: 37, y: 86, rot: 1.5 },
];
const CARD_HALF_H = 7;
const CENTER_HALF_H = 10;

const inr = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

export default function EvidenceBoard() {
  const ring = FEATURED_RING;
  const members = ring.topMembers.slice(0, MEMBER_SLOTS.length).map((m, i) => ({ ...m, ...MEMBER_SLOTS[i] }));
  const tags = [
    `${ring.edgeCounts.card} shared cards`,
    `${ring.edgeCounts.device} shared devices`,
    `${ring.edgeCounts.address} shared addresses`,
  ];

  return (
    <figure className="m-0">
      <div
        className="eb-play board-texture relative aspect-[4/3] w-full overflow-hidden rounded-md border border-border bg-muted shadow-sm [container-type:inline-size]"
        role="img"
        aria-label={`Evidence board: ${ring.members} accounts linked into ${ring.id} by ${tags.join(", ")}; ring score ${ring.score}%, flagged for review.`}
      >
        <svg viewBox="0 0 100 75" className="absolute inset-0 h-full w-full" aria-hidden="true">
          {members.map((m, i) => {
            const ax = m.x;
            const ay = (m.y - CARD_HALF_H) * 0.75;
            const bx = CENTER.x;
            const by = (CENTER.y - CENTER_HALF_H) * 0.75;
            const cx = (ax + bx) / 2;
            const cy = (ay + by) / 2 + 5;
            return (
              <path
                key={m.id}
                className="eb-thread"
                pathLength="1"
                d={`M${ax} ${ay} Q${cx} ${cy} ${bx} ${by}`}
                style={{ animationDelay: `${0.75 + i * 0.2}s` }}
              />
            );
          })}
        </svg>

        {/* Ring card */}
        <div
          className="eb-card absolute w-[34%] rounded-sm border border-border bg-card px-[2.4cqw] py-[2cqw] text-card-foreground shadow-lg"
          style={{ left: `${CENTER.x}%`, top: `${CENTER.y}%`, "--rot": "-0.5deg", transform: "translate(-50%, -50%) rotate(-0.5deg)" }}
        >
          <Pin />
          <div className="font-display text-[clamp(13px,3.2cqw,22px)] font-extrabold leading-none [font-stretch:75%]">{ring.id}</div>
          <div className="mt-[1cqw] text-[clamp(9px,1.9cqw,13px)] leading-snug text-muted-foreground">
            {ring.members} linked accounts
            <br />
            {inr(ring.exposure)} exposure
          </div>
        </div>

        {/* Member cards */}
        {members.map((m, i) => (
          <div
            key={m.id}
            className="eb-card absolute w-[22%] rounded-sm border border-border bg-card px-[1.8cqw] py-[1.4cqw] text-card-foreground shadow-sm"
            style={{
              left: `${m.x}%`,
              top: `${m.y}%`,
              "--rot": `${m.rot}deg`,
              transform: `translate(-50%, -50%) rotate(${m.rot}deg)`,
              animationDelay: `${0.12 + i * 0.12}s`,
            }}
          >
            <Pin />
            <div className="font-mono text-[clamp(9px,2.1cqw,14px)] font-semibold leading-tight">{m.id}</div>
            <div className="text-[clamp(8px,1.7cqw,12px)] leading-tight text-muted-foreground">risk {m.risk.toFixed(1)}%</div>
          </div>
        ))}

        {/* Shared-detail tags */}
        <div
          className="absolute flex -translate-x-1/2 flex-wrap justify-center gap-[1cqw]"
          style={{ left: `${CENTER.x}%`, top: `${CENTER.y + CENTER_HALF_H + 4}%`, width: "48%" }}
        >
          {tags.map((t, i) => (
            <span key={t} className="eb-fade evidence-tag !text-[clamp(8px,1.6cqw,11px)]" style={{ animationDelay: `${1.7 + i * 0.12}s` }}>
              {t}
            </span>
          ))}
        </div>

        {/* Stamp */}
        <div
          className="eb-stamp absolute bottom-[6%] right-[4%] border-[3px] border-double border-primary bg-card/70 px-[2cqw] py-[1.2cqw] text-center text-primary"
          style={{ transform: "rotate(-7deg)" }}
        >
          <div className="font-display text-[clamp(10px,2.6cqw,17px)] font-extrabold uppercase leading-none tracking-[0.06em] [font-stretch:70%]">
            Flagged for review
          </div>
          <div className="mt-[0.6cqw] font-mono text-[clamp(8px,1.6cqw,11px)] leading-none">ring score {ring.score}%</div>
        </div>
      </div>
      <figcaption className="mt-3 text-xs text-muted-foreground">
        Top ring candidate from the saved V4 artifacts. A score ranks cases for review; it is not proof of abuse.
      </figcaption>
    </figure>
  );
}

function Pin() {
  return (
    <span
      aria-hidden="true"
      className="absolute -top-[5px] left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-primary shadow-[0_2px_3px_rgb(0_0_0/0.35)]"
    />
  );
}
