import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import ForceGraph2D from "react-force-graph-2d";
import { getGraphOverview } from "../api/graph";
import { getQueue } from "../api/queue";
import { getRing, getRings } from "../api/rings";
import { EDGE_TYPES } from "../constants";

const EDGE_COLORS = Object.fromEntries(EDGE_TYPES.map((e) => [e.key, e.color]));

const EDGE_LABELS = {
  shares_device: "Device",
  shares_address: "Address",
  shares_phone: "Phone",
  shares_payment_instrument: "Payment",
  shares_ip_prefix: "IP",
  shares_coupon: "Coupon",
};

// Force layout tuning. Most of the layout is computed before the first paint
// (warm-up ticks), so the graph appears already arranged and only settles
// briefly on screen instead of drifting for seconds.
const LAYOUT_WARMUP_TICKS = 120;
const LAYOUT_COOLDOWN_TICKS = 90;
const LAYOUT_ALPHA_DECAY = 0.035;
// Node shadows and ID labels are drawn only from 100% zoom (labels are 8px
// there; zoomed out they are unreadable), or for the selected community and
// the hovered node.
const DETAIL_ZOOM = 1;
// Zoom buttons step from the current zoom with a short eased transition.
const ZOOM_STEP = 2;
const ZOOM_MS = 250;
// The first layout waits for the ring list (it decides which communities are
// highlighted), but never longer than this.
const RING_LIST_WAIT_MS = 2500;

const COMMUNITY_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#84cc16",
  "#f97316",
  "#a855f7",
  "#14b8a6",
  "#eab308",
  "#6366f1",
  "#22c55e",
  "#ef4444",
  "#0ea5e9",
];

/*
 * ForceGraph can mutate link.source/link.target from string IDs
 * into node objects. Always normalize them before using them.
 */
const getNodeId = (value) => {
  if (value == null) return null;

  if (typeof value === "object") {
    return value.id ?? null;
  }

  return String(value);
};

const getEdgeEndpointId = (value) => getNodeId(value);

export default function Rings() {
  const [graph, setGraph] = useState({
    nodes: [],
    links: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [edgeFilter, setEdgeFilter] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [highlightId, setHighlightId] = useState(null);

  const [queue, setQueue] = useState([]);

  /*
   * Ring-level detector state.
   *
   * The existing account queue, graph, and community visualisation remain
   * unchanged. RingWatch now overlays the trained ring model on top of those
   * communities so the UI can treat the network as the primary object while
   * preserving the existing account-level investigation workflow.
   */
  const [ringCandidates, setRingCandidates] = useState([]);
  const [ringModel, setRingModel] = useState({});
  const [selectedRingId, setSelectedRingId] = useState(null);
  const [selectedRing, setSelectedRing] = useState(null);
  const [ringLoading, setRingLoading] = useState(true);
  const [ringError, setRingError] = useState(null);
  // True once the first ring list answered, failed, or took too long; the
  // graph is laid out after that, so it is arranged once instead of twice.
  const [ringsReady, setRingsReady] = useState(false);
  // After the first layout, filter changes animate instead of pre-computing.
  const [firstLayoutDone, setFirstLayoutDone] = useState(false);
  // The canvas is sized to its box; left unset it takes the whole window,
  // so zoom-to-fit centred the graph off-screen and drew hidden pixels.
  const [graphBox, setGraphBox] = useState(null);
  const [graphSize, setGraphSize] = useState({ width: 0, height: 0 });
  const showGraph = ringsReady && graphSize.width > 0;

  const [communityLimit, setCommunityLimit] = useState(3);
  const [selectedCommunityIndex, setSelectedCommunityIndex] =
    useState(0);

  const fgRef = useRef();
  const initialFitDone = useRef(false);
  const settledFitDone = useRef(false);
  const paletteRef = useRef(null);
  const communityAnchorsRef = useRef(new Map());

  const navigate = useNavigate();

  /*
   * ------------------------------------------------------------
   * Fetch graph + investigation queue
   * ------------------------------------------------------------
   */

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      getGraphOverview(),
      getQueue(1000),
    ])
      .then(([data, queueData]) => {
        if (cancelled) return;

        setGraph({
          nodes: data.nodes || [],

          links: (data.edges || []).map((edge) => ({
            source: getEdgeEndpointId(edge.source),
            target: getEdgeEndpointId(edge.target),
            edge_type: edge.edge_type,
            weight: edge.weight,
          })),
        });

        setQueue(queueData.accounts || []);

        setLoading(false);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(e.message || "Failed to load graph");
        setLoading(false);
      });

    /*
     * Ring detector is loaded independently so a transient ring-artifact
     * problem cannot blank the existing graph page.
     */
    const ringWait = setTimeout(
      () => setRingsReady(true),
      RING_LIST_WAIT_MS
    );

    getRings(250, false)
      .then((data) => {
        if (cancelled) return;
        clearTimeout(ringWait);

        const nextRings = Array.isArray(data?.rings)
          ? data.rings
          : [];

        setRingCandidates(nextRings);
        setRingModel(data?.model || {});
        setSelectedRingId((current) => {
          if (current && nextRings.some((r) => r.candidate_id === current)) {
            return current;
          }
          return nextRings[0]?.candidate_id || null;
        });
        setRingLoading(false);
        setRingsReady(true);
      })
      .catch((e) => {
        if (cancelled) return;
        clearTimeout(ringWait);

        setRingError(
          e?.message ||
            "Ring detector is unavailable; showing graph/community fallback."
        );
        setRingLoading(false);
        setRingsReady(true);
      });

    return () => {
      cancelled = true;
      clearTimeout(ringWait);
    };
  }, []);

  useEffect(() => {
    if (!selectedRingId) {
      setSelectedRing(null);
      return;
    }

    let cancelled = false;
    setRingLoading(true);

    getRing(selectedRingId)
      .then((data) => {
        if (!cancelled) {
          setSelectedRing(data || null);
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setRingError(e?.message || "Failed to load ring details");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setRingLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedRingId]);

  /*
   * ------------------------------------------------------------
   * Build communities
   * ------------------------------------------------------------
   *
   * Prefer backend-provided community_id assignments.
   * Fall back to connected components for older artifacts.
   */

  const ringByMember = useMemo(() => {
    const map = new Map();

    for (const ring of ringCandidates) {
      for (const memberId of ring.member_ids || []) {
        const key = String(memberId);
        const current = map.get(key);

        if (
          !current ||
          Number(ring.ring_score || 0) >
            Number(current.ring_score || 0)
        ) {
          map.set(key, ring);
        }
      }
    }

    return map;
  }, [ringCandidates]);

  /*
   * Ring detector cards are ordered by model score. The graph/community view
   * remains available below it so existing visual investigation controls are
   * preserved.
   */
  const detectedRings = useMemo(
    () =>
      ringCandidates
        .filter((ring) => Boolean(ring.detected))
        .sort(
          (a, b) =>
            Number(b.ring_score || 0) -
            Number(a.ring_score || 0)
        ),
    [ringCandidates]
  );

  const communities = useMemo(() => {
    const queueById = new Map(
      queue.map((account) => [
        String(account.account_id),
        account,
      ])
    );

    const hasCommunityAssignments = graph.nodes.some(
      (node) =>
        node.community_id !== null &&
        node.community_id !== undefined
    );

    const groups = new Map();

    if (hasCommunityAssignments) {
      graph.nodes.forEach((node) => {
        const key = String(
          node.community_id ?? `node:${node.id}`
        );

        if (!groups.has(key)) {
          groups.set(key, []);
        }

        groups.get(key).push(node.id);
      });
    } else {
      const adjacency = new Map();

      graph.nodes.forEach((node) => {
        adjacency.set(node.id, new Set());
      });

      graph.links.forEach((link) => {
        const source = getEdgeEndpointId(link.source);
        const target = getEdgeEndpointId(link.target);

        if (!source || !target) {
          return;
        }

        if (!adjacency.has(source)) {
          adjacency.set(source, new Set());
        }

        if (!adjacency.has(target)) {
          adjacency.set(target, new Set());
        }

        adjacency.get(source).add(target);
        adjacency.get(target).add(source);
      });

      const visited = new Set();

      graph.nodes.forEach((node) => {
        if (visited.has(node.id)) {
          return;
        }

        const stack = [node.id];
        const members = [];

        visited.add(node.id);

        while (stack.length) {
          const current = stack.pop();

          members.push(current);

          for (const next of adjacency.get(current) || []) {
            if (!visited.has(next)) {
              visited.add(next);
              stack.push(next);
            }
          }
        }

        groups.set(
          `component:${node.id}`,
          members
        );
      });
    }

    const result = [];

    for (const [communityId, members] of groups.entries()) {
      const memberSet = new Set(members);

      const flaggedMembers = members
        .map((id) => queueById.get(String(id)))
        .filter(Boolean);

      const peak = flaggedMembers.reduce(
        (best, item) => {
          if (!best) {
            return item;
          }

          return Number(item.proba || 0) >
            Number(best.proba || 0)
            ? item
            : best;
        },
        null
      );

      const candidateRings = members
        .map((memberId) =>
          ringByMember.get(String(memberId))
        )
        .filter(Boolean)
        .sort(
          (a, b) =>
            Number(b.ring_score || 0) -
            Number(a.ring_score || 0)
        );

      const ringCandidate = candidateRings[0] || null;

      const internalLinks = graph.links.filter(
        (link) => {
          const source = getEdgeEndpointId(
            link.source
          );

          const target = getEdgeEndpointId(
            link.target
          );

          return (
            memberSet.has(source) &&
            memberSet.has(target)
          );
        }
      );

      const edgeCounts = {};

      internalLinks.forEach((link) => {
        const edgeType = link.edge_type;

        edgeCounts[edgeType] =
          (edgeCounts[edgeType] || 0) + 1;
      });

      /*
       * Find the strongest internal relationship.
       */
      const strongestEdge = internalLinks.reduce(
        (strongest, link) => {
          const weight = Number(
            link.weight || 0
          );

          if (
            !strongest ||
            weight >
              Number(strongest.weight || 0)
          ) {
            return {
              ...link,

              source: getEdgeEndpointId(
                link.source
              ),

              target: getEdgeEndpointId(
                link.target
              ),
            };
          }

          return strongest;
        },
        null
      );

      result.push({
        communityId,
        members,
        flaggedMembers,
        peak,
        memberLinks: internalLinks.length,
        edgeCounts,
        strongestEdge,
        ringCandidate,
        ringScore: Number(ringCandidate?.ring_score || 0),
        ringDetected: Boolean(ringCandidate?.detected),
        ringTier: ringCandidate?.risk_tier || "LOW",
        ringAction:
          ringCandidate?.recommended_action ||
          "Monitor — no immediate refund action",
      });
    }

    return result
      .filter(
        (community) =>
          community.members.length > 1 ||
          community.flaggedMembers.length > 0
      )
      .sort((a, b) => {
        const ringDelta =
          Number(b.ringScore || 0) -
          Number(a.ringScore || 0);

        if (Math.abs(ringDelta) > 0.000001) {
          return ringDelta;
        }

        return (
          Number(b.peak?.proba || 0) -
          Number(a.peak?.proba || 0)
        );
      });
  }, [
    graph.nodes,
    graph.links,
    queue,
    ringByMember,
  ]);

  /*
   * ------------------------------------------------------------
   * IMPORTANT:
   * highlightedCommunities MUST be initialized BEFORE any
   * effect/callback that references it.
   *
   * This fixes:
   *
   * Cannot access 'highlightedCommunities'
   * before initialization
   * ------------------------------------------------------------
   */

  const highlightedCommunities = useMemo(
    () =>
      communities.slice(
        0,
        communityLimit
      ),
    [
      communities,
      communityLimit,
    ]
  );

  /*
   * Keep selected index valid when the number of highlighted
   * communities changes.
   */
  useEffect(() => {
    if (
      highlightedCommunities.length === 0
    ) {
      if (selectedCommunityIndex !== 0) {
        setSelectedCommunityIndex(0);
      }

      return;
    }

    if (
      selectedCommunityIndex >=
      highlightedCommunities.length
    ) {
      setSelectedCommunityIndex(0);
    }
  }, [
    highlightedCommunities.length,
    selectedCommunityIndex,
  ]);

  const selectedCommunity =
    highlightedCommunities[
      selectedCommunityIndex
    ] ||
    highlightedCommunities[0] ||
    null;

  const selectedMemberSet = useMemo(
    () =>
      new Set(
        selectedCommunity?.members || []
      ),
    [selectedCommunity]
  );

  /*
   * Map account ID → highlighted community index.
   */
  const communityByNode = useMemo(() => {
    const map = new Map();

    highlightedCommunities.forEach(
      (community, communityIndex) => {
        community.members.forEach(
          (memberId) => {
            map.set(
              String(memberId),
              communityIndex
            );
          }
        );
      }
    );

    return map;
  }, [highlightedCommunities]);

  /*
   * ------------------------------------------------------------
   * Edge filter
   * ------------------------------------------------------------
   */

  const filteredLinks = useMemo(() => {
    if (edgeFilter === "ALL") {
      return graph.links;
    }

    return graph.links.filter(
      (link) =>
        link.edge_type === edgeFilter
    );
  }, [
    graph.links,
    edgeFilter,
  ]);

  /*
   * ------------------------------------------------------------
   * Search filter
   * ------------------------------------------------------------
   */

  const filteredNodes = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    if (!term) {
      return graph.nodes;
    }

    return graph.nodes.filter((node) =>
      String(node.id)
        .toLowerCase()
        .includes(term)
    );
  }, [
    graph.nodes,
    searchTerm,
  ]);

  /*
   * ------------------------------------------------------------
   * Node degree calculation
   * ------------------------------------------------------------
   */

  const degrees = useMemo(() => {
    const deg = {};

    filteredLinks.forEach((link) => {
      const source = getEdgeEndpointId(
        link.source
      );

      const target = getEdgeEndpointId(
        link.target
      );

      if (source) {
        deg[source] =
          (deg[source] || 0) + 1;
      }

      if (target) {
        deg[target] =
          (deg[target] || 0) + 1;
      }
    });

    return deg;
  }, [filteredLinks]);

  /*
   * ------------------------------------------------------------
   * Graph data
   * ------------------------------------------------------------
   */

  const graphData = useMemo(() => {
    const nodeIds = new Set(
      filteredNodes.map(
        (node) => String(node.id)
      )
    );

    return {
      nodes: filteredNodes,

      links: filteredLinks.filter(
        (link) => {
          const source =
            getEdgeEndpointId(
              link.source
            );

          const target =
            getEdgeEndpointId(
              link.target
            );

          return (
            !searchTerm ||
            (
              nodeIds.has(
                String(source)
              ) &&
              nodeIds.has(
                String(target)
              )
            )
          );
        }
      ),
    };
  }, [
    filteredNodes,
    filteredLinks,
    searchTerm,
  ]);

  useEffect(() => {
    if (!graphBox) {
      return undefined;
    }

    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width);
      const height = Math.round(entry.contentRect.height);

      setGraphSize((current) =>
        current.width === width && current.height === height
          ? current
          : { width, height }
      );
    });

    observer.observe(graphBox);

    return () => observer.disconnect();
  }, [graphBox]);

  /*
   * ------------------------------------------------------------
   * Community-aware force layout
   * ------------------------------------------------------------
   */

  // Layout effect: the graph library applies new data (and runs the warm-up
  // ticks) on a timer after commit, so forces set here are in place first.
  useLayoutEffect(() => {
    if (
      !fgRef.current ||
      !graphData.nodes.length
    ) {
      return;
    }

    const fg = fgRef.current;

    /*
     * Base graph forces.
     */
    fg.d3Force(
      "charge"
    ).strength(-55);

    fg.d3Force(
      "link"
    ).distance(24);

    fg.d3Force(
      "center"
    ).strength(0.06);

    /*
     * Map node → community.
     */
    const nodeCommunity = new Map();

    highlightedCommunities.forEach(
      (
        community,
        communityIndex
      ) => {
        community.members.forEach(
          (memberId) => {
            nodeCommunity.set(
              String(memberId),
              communityIndex
            );
          }
        );
      }
    );

    const anchorCount =
      highlightedCommunities.length;

    /*
     * Keep community anchors relatively close.
     */
    const spacing = Math.max(
      90,
      Math.min(
        190,
        720 /
          Math.max(
            1,
            Math.sqrt(anchorCount)
          )
      )
    );

    const columns = Math.max(
      1,
      Math.ceil(
        Math.sqrt(anchorCount)
      )
    );

    const rows = Math.max(
      1,
      Math.ceil(
        anchorCount / columns
      )
    );

    const anchors = new Map();

    highlightedCommunities.forEach(
      (
        community,
        index
      ) => {
        const col =
          index % columns;

        const row =
          Math.floor(
            index / columns
          );

        anchors.set(index, {
          x:
            (
              col -
              (columns - 1) / 2
            ) * spacing,

          y:
            (
              row -
              (rows - 1) / 2
            ) * spacing,
        });
      }
    );

    communityAnchorsRef.current =
      anchors;

    /*
     * Light community force.
     *
     * This intentionally does NOT overpower the normal
     * graph forces.
     */
    const communityForce = () => {
      const nodes =
        graphData.nodes;

      for (const node of nodes) {
        const communityIndex =
          nodeCommunity.get(
            String(node.id)
          );

        if (
          communityIndex == null
        ) {
          continue;
        }

        const anchor =
          anchors.get(
            communityIndex
          );

        if (!anchor) {
          continue;
        }

        node.vx +=
          (anchor.x - node.x) *
          0.008;

        node.vy +=
          (anchor.y - node.y) *
          0.008;
      }
    };

    fg.d3Force(
      "community",
      communityForce
    );

    fg.d3ReheatSimulation();

    /*
     * Initial zoom-to-fit.
     */
    return undefined;
  }, [
    graphData,
    highlightedCommunities,
    showGraph,
  ]);

  /*
   * ------------------------------------------------------------
   * Community background rendering
   * ------------------------------------------------------------
   */

  const drawCommunityBackgrounds = (
    ctx,
    globalScale
  ) => {
    /*
     * Convex hull.
     */
    const getConvexHull = (
      points
    ) => {
      if (
        points.length <= 1
      ) {
        return points;
      }

      const sorted = [
        ...points,
      ].sort((a, b) => {
        if (
          a.x !== b.x
        ) {
          return a.x - b.x;
        }

        return a.y - b.y;
      });

      const cross = (
        o,
        a,
        b
      ) =>
        (a.x - o.x) *
          (b.y - o.y) -
        (a.y - o.y) *
          (b.x - o.x);

      const lower = [];

      for (
        const point of sorted
      ) {
        while (
          lower.length >= 2 &&
          cross(
            lower[
              lower.length - 2
            ],
            lower[
              lower.length - 1
            ],
            point
          ) <= 0
        ) {
          lower.pop();
        }

        lower.push(point);
      }

      const upper = [];

      for (
        let i =
          sorted.length - 1;
        i >= 0;
        i--
      ) {
        const point =
          sorted[i];

        while (
          upper.length >= 2 &&
          cross(
            upper[
              upper.length - 2
            ],
            upper[
              upper.length - 1
            ],
            point
          ) <= 0
        ) {
          upper.pop();
        }

        upper.push(point);
      }

      lower.pop();
      upper.pop();

      return lower.concat(
        upper
      );
    };

    /*
     * Rounded polygon renderer.
     */
    const drawRoundedPolygon = (
      points
    ) => {
      if (!points.length) {
        return;
      }

      if (
        points.length === 1
      ) {
        ctx.arc(
          points[0].x,
          points[0].y,
          1,
          0,
          2 * Math.PI
        );

        return;
      }

      if (
        points.length === 2
      ) {
        ctx.moveTo(
          points[0].x,
          points[0].y
        );

        ctx.lineTo(
          points[1].x,
          points[1].y
        );

        return;
      }

      const corner =
        10 / globalScale;

      const getPoint = (
        index
      ) =>
        points[
          (index +
            points.length) %
            points.length
        ];

      for (
        let i = 0;
        i < points.length;
        i++
      ) {
        const current =
          getPoint(i);

        const next =
          getPoint(i + 1);

        const dx =
          next.x -
          current.x;

        const dy =
          next.y -
          current.y;

        const length =
          Math.sqrt(
            dx * dx +
              dy * dy
          ) || 1;

        const trim =
          Math.min(
            corner,
            length / 3
          );

        const startX =
          current.x +
          (dx / length) *
            trim;

        const startY =
          current.y +
          (dy / length) *
            trim;

        const endX =
          next.x -
          (dx / length) *
            trim;

        const endY =
          next.y -
          (dy / length) *
            trim;

        if (i === 0) {
          ctx.moveTo(
            startX,
            startY
          );
        } else {
          ctx.lineTo(
            startX,
            startY
          );
        }

        ctx.quadraticCurveTo(
          current.x,
          current.y,
          endX,
          endY
        );
      }

      ctx.closePath();
    };

    /*
     * Draw every highlighted community.
     */
    highlightedCommunities.forEach(
      (
        community,
        communityIndex
      ) => {
        const nodeById =
          new Map(
            graphData.nodes.map(
              (node) => [
                String(node.id),
                node,
              ]
            )
          );

        const members =
          community.members
            .map(
              (memberId) =>
                nodeById.get(
                  String(memberId)
                )
            )
            .filter(
              (node) =>
                node &&
                typeof node.x ===
                  "number" &&
                typeof node.y ===
                  "number"
            );

        if (!members.length) {
          return;
        }

        const color =
          COMMUNITY_COLORS[
            communityIndex %
              COMMUNITY_COLORS.length
          ];

        const hex =
          color.replace(
            "#",
            ""
          );

        const r =
          parseInt(
            hex.substring(0, 2),
            16
          );

        const g =
          parseInt(
            hex.substring(2, 4),
            16
          );

        const b =
          parseInt(
            hex.substring(4, 6),
            16
          );

        /*
         * Small visual padding.
         */
        const padding =
          10 / globalScale;

        /*
         * One-member community.
         */
        if (
          members.length === 1
        ) {
          const node =
            members[0];

          const radius =
            18 / globalScale;

          ctx.beginPath();

          ctx.arc(
            node.x,
            node.y,
            radius,
            0,
            2 * Math.PI
          );

          ctx.fillStyle =
            `rgba(${r}, ${g}, ${b}, 0.035)`;

          ctx.fill();

          ctx.strokeStyle =
            `rgba(${r}, ${g}, ${b}, 0.22)`;

          ctx.lineWidth =
            1.2 / globalScale;

          ctx.stroke();

          return;
        }

        /*
         * Two-member community.
         * Draw a compact capsule.
         */
        if (
          members.length === 2
        ) {
          const [
            a,
            bPoint,
          ] = members;

          const dx =
            bPoint.x - a.x;

          const dy =
            bPoint.y - a.y;

          const distance =
            Math.sqrt(
              dx * dx +
                dy * dy
            ) || 1;

          const nx =
            -dy / distance;

          const ny =
            dx / distance;

          const radius =
            padding +
            6 / globalScale;

          ctx.beginPath();

          ctx.moveTo(
            a.x + nx * radius,
            a.y + ny * radius
          );

          ctx.lineTo(
            bPoint.x +
              nx * radius,
            bPoint.y +
              ny * radius
          );

          ctx.quadraticCurveTo(
            bPoint.x +
              nx * radius +
              (dx / distance) *
                radius,

            bPoint.y +
              ny * radius +
              (dy / distance) *
                radius,

            bPoint.x -
              nx * radius,

            bPoint.y -
              ny * radius
          );

          ctx.lineTo(
            a.x - nx * radius,
            a.y - ny * radius
          );

          ctx.quadraticCurveTo(
            a.x -
              nx * radius -
              (dx / distance) *
                radius,

            a.y -
              ny * radius -
              (dy / distance) *
                radius,

            a.x +
              nx * radius,

            a.y +
              ny * radius
          );

          ctx.closePath();

          ctx.fillStyle =
            `rgba(${r}, ${g}, ${b}, 0.035)`;

          ctx.fill();

          ctx.strokeStyle =
            `rgba(${r}, ${g}, ${b}, 0.22)`;

          ctx.lineWidth =
            1.2 / globalScale;

          ctx.stroke();

          return;
        }

        /*
         * Three or more members.
         */
        const hull =
          getConvexHull(
            members.map(
              (node) => ({
                x: node.x,
                y: node.y,
              })
            )
          );

        if (
          hull.length < 3
        ) {
          return;
        }

        const centroidX =
          members.reduce(
            (sum, member) =>
              sum + member.x,
            0
          ) /
          members.length;

        const centroidY =
          members.reduce(
            (sum, member) =>
              sum + member.y,
            0
          ) /
          members.length;

        /*
         * Expand the hull only slightly.
         */
        const expandedHull =
          hull.map(
            (point) => {
              let nearestDistance =
                Infinity;

              for (
                const member of members
              ) {
                if (
                  member.x ===
                    point.x &&
                  member.y ===
                    point.y
                ) {
                  continue;
                }

                const dx =
                  member.x -
                  point.x;

                const dy =
                  member.y -
                  point.y;

                const distance =
                  Math.sqrt(
                    dx * dx +
                      dy * dy
                  );

                if (
                  distance > 0
                ) {
                  nearestDistance =
                    Math.min(
                      nearestDistance,
                      distance
                    );
                }
              }

              const dx =
                point.x -
                centroidX;

              const dy =
                point.y -
                centroidY;

              const distance =
                Math.sqrt(
                  dx * dx +
                    dy * dy
                ) || 1;

              const localPadding =
                Math.min(
                  padding,

                  Number.isFinite(
                    nearestDistance
                  )
                    ? nearestDistance *
                        0.18
                    : padding
                );

              return {
                x:
                  point.x +
                  (dx / distance) *
                    localPadding,

                y:
                  point.y +
                  (dy / distance) *
                    localPadding,
              };
            }
          );

        ctx.beginPath();

        drawRoundedPolygon(
          expandedHull
        );

        /*
         * Very subtle fill.
         */
        ctx.fillStyle =
          `rgba(${r}, ${g}, ${b}, 0.035)`;

        ctx.fill();

        /*
         * Subtle border.
         */
        ctx.strokeStyle =
          `rgba(${r}, ${g}, ${b}, 0.22)`;

        ctx.lineWidth =
          1.2 / globalScale;

        ctx.stroke();
      }
    );
  };

  /*
   * ------------------------------------------------------------
   * Theme helpers
   * ------------------------------------------------------------
   */

  const getCSSVar = (
    name
  ) => {
    const raw = getComputedStyle(
      document.documentElement
    )
      .getPropertyValue(name)
      .trim();

    // Vars store raw HSL channels; wrap so the value is a valid canvas color.
    return raw ? `hsl(${raw})` : "";
  };

  // Theme colours for the canvas, read once per frame. Reading them for every
  // node (getComputedStyle x 2 per node per frame) made the animation stutter.
  const readPalette = () => ({
    isDark: document.documentElement.classList.contains("dark"),
    primary: getCSSVar("--primary") || "#000000",
    muted: getCSSVar("--muted-foreground") || "#666666",
  });

  /*
   * ------------------------------------------------------------
   * Node interactions
   * ------------------------------------------------------------
   */

  const handleNodeClick = (
    node
  ) => {
    if (
      node.is_focus
    ) {
      navigate(
        `/investigations/${node.id}`
      );
    }
  };

  const handleNodeHover = (
    node
  ) => {
    setHighlightId(
      node
        ? node.id
        : null
    );
  };

  /*
   * ------------------------------------------------------------
   * Zoom controls
   * ------------------------------------------------------------
   */

  const zoomIn = () => {
    const fg = fgRef.current;
    if (!fg) return;
    fg.zoom(fg.zoom() * ZOOM_STEP, ZOOM_MS);
  };

  const zoomOut = () => {
    const fg = fgRef.current;
    if (!fg) return;
    fg.zoom(fg.zoom() / ZOOM_STEP, ZOOM_MS);
  };

  const resetZoom = () => {
    if (
      !fgRef.current ||
      !graphData.nodes.length
    ) {
      return;
    }

    fgRef.current.zoomToFit(
      400,
      40
    );
  };

  const selectRingCandidate = (candidateId) => {
    setSelectedRingId(candidateId || null);
  };

  const detectedRingCount = detectedRings.length;
  const ringCandidateCount = ringCandidates.length;
  const ringOperatingThreshold =
    Number(ringModel?.operating_threshold);

  const ringThresholdLabel = Number.isFinite(
    ringOperatingThreshold
  )
    ? `${(ringOperatingThreshold * 100).toFixed(2)}%`
    : "—";

  /*
   * ------------------------------------------------------------
   * Loading / error states
   * ------------------------------------------------------------
   */

  if (loading) {
    return (
      <div className="p-6">
        Loading graph…
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 text-destructive">
        {error}
      </div>
    );
  }

  if (!graph.nodes.length) {
    return (
      <div className="p-6">
        No graph data.
      </div>
    );
  }

  /*
   * ------------------------------------------------------------
   * UI
   * ------------------------------------------------------------
   */

  return (
    <div className="space-y-6">

      {/* Ring-level detector overview */}

      <div>
        <div className="flex items-end justify-between gap-3 mb-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Ring-level detection
            </p>

            <h2 className="page-title">
              Suspicious abuse networks
            </h2>

            <p className="text-sm text-muted-foreground mt-1 max-w-3xl">
              The trained ring model scores candidate networks first. The
              existing account-level model then ranks members inside each
              detected ring for investigation.
            </p>
          </div>

          <div className="text-right text-xs text-muted-foreground">
            {ringLoading
              ? "Loading detector…"
              : `${ringCandidateCount} candidates`}
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          <div className="rounded-lg border border-border bg-card p-4">
            <span className="text-xs text-muted-foreground block">
              Ring candidates
            </span>
            <span className="font-semibold text-lg mt-1 block">
              {ringCandidateCount || "—"}
            </span>
          </div>

          <div className="rounded-lg border border-border bg-card p-4">
            <span className="text-xs text-muted-foreground block">
              Detected rings
            </span>
            <span className="font-semibold text-lg mt-1 block">
              {ringCandidates.length
                ? detectedRingCount
                : "—"}
            </span>
          </div>

          <div className="rounded-lg border border-border bg-card p-4">
            <span className="text-xs text-muted-foreground block">
              Test precision
            </span>
            <span className="font-semibold text-lg mt-1 block">
              {Number.isFinite(
                Number(ringModel?.test?.precision)
              )
                ? `${(
                    Number(
                      ringModel.test.precision
                    ) * 100
                  ).toFixed(1)}%`
                : "—"}
            </span>
          </div>

          <div className="rounded-lg border border-border bg-card p-4">
            <span className="text-xs text-muted-foreground block">
              Test recall
            </span>
            <span className="font-semibold text-lg mt-1 block">
              {Number.isFinite(
                Number(ringModel?.test?.recall)
              )
                ? `${(
                    Number(
                      ringModel.test.recall
                    ) * 100
                  ).toFixed(1)}%`
                : "—"}
            </span>
          </div>
        </div>

        {ringError && (
          <div className="mb-4 rounded-md border border-tag/60 bg-tag/15 px-3 py-2 text-xs text-muted-foreground">
            {ringError}
          </div>
        )}

        {ringCandidates.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {ringCandidates.slice(0, 6).map((ring) => (
              <button
                key={ring.candidate_id}
                type="button"
                onClick={() => selectRingCandidate(ring.candidate_id)}
                className={`w-full text-left rounded-lg border bg-card p-4 transition-colors ${
                  String(selectedRingId) ===
                  String(ring.candidate_id)
                    ? "border-foreground ring-1 ring-foreground/10"
                    : "border-border hover:bg-accent"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {ring.candidate_id}
                    </p>
                    <p className="font-semibold mt-1">
                      {ring.member_count} connected accounts
                    </p>
                  </div>

                  <span className="text-xs font-semibold rounded-full border border-border px-2 py-1">
                    {(
                      Number(ring.ring_score || 0) * 100
                    ).toFixed(1)}
                    %
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-4 text-xs">
                  <div>
                    <span className="text-muted-foreground block">
                      Risk tier
                    </span>
                    <span className="font-semibold">
                      {ring.risk_tier || "LOW"}
                    </span>
                  </div>

                  <div>
                    <span className="text-muted-foreground block">
                      Exposure
                    </span>
                    <span className="font-semibold">
                      ₹{Number(
                        ring.exposure || 0
                      ).toLocaleString("en-IN", {
                        maximumFractionDigits: 0,
                      })}
                    </span>
                  </div>

                  <div>
                    <span className="text-muted-foreground block">
                      Mean member risk
                    </span>
                    <span className="font-semibold">
                      {(
                        Number(
                          ring.mean_account_risk || 0
                        ) * 100
                      ).toFixed(1)}
                      %
                    </span>
                  </div>

                  <div>
                    <span className="text-muted-foreground block">
                      Internal links
                    </span>
                    <span className="font-semibold">
                      {ring.internal_edge_count ?? "—"}
                    </span>
                  </div>
                </div>

                <p className="text-2xs text-muted-foreground mt-4">
                  {ring.detected
                    ? ring.recommended_action ||
                      "Route to investigation"
                    : `Below operating threshold ${ringThresholdLabel}`}
                </p>
              </button>
            ))}
          </div>
        )}

        {selectedRing && (
          <div className="mt-4 rounded-lg border border-border bg-muted/20 p-4">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Selected ring
                </p>

                <h3 className="text-lg font-semibold mt-1">
                  {selectedRing.candidate_id}
                </h3>

                <p className="text-sm text-muted-foreground mt-1">
                  Model score{" "}
                  <span className="font-semibold text-foreground">
                    {(
                      Number(selectedRing.ring_score || 0) *
                      100
                    ).toFixed(1)}
                    %
                  </span>
                  {" · "}
                  {selectedRing.risk_tier || "LOW"}
                  {" · "}
                  {selectedRing.member_count || 0} accounts
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  const first =
                    selectedRing.members?.[0]
                      ?.account_id;

                  if (first) {
                    navigate(
                      `/investigations/${first}`
                    );
                  }
                }}
                className="border border-border rounded-md px-3 py-2 text-xs hover:bg-accent whitespace-nowrap"
              >
                Investigate highest-risk member →
              </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 text-sm">
              <div>
                <span className="text-xs text-muted-foreground block">
                  Exposure
                </span>
                <span className="font-semibold">
                  ₹{Number(
                    selectedRing.exposure || 0
                  ).toLocaleString("en-IN", {
                    maximumFractionDigits: 0,
                  })}
                </span>
              </div>

              <div>
                <span className="text-xs text-muted-foreground block">
                  Max member risk
                </span>
                <span className="font-semibold">
                  {(
                    Number(
                      selectedRing.max_account_risk || 0
                    ) * 100
                  ).toFixed(1)}
                  %
                </span>
              </div>

              <div>
                <span className="text-xs text-muted-foreground block">
                  Strongest link
                </span>
                <span className="font-semibold">
                  {selectedRing.metrics?.strongest_edge
                    ?.label ||
                    EDGE_LABELS[
                      selectedRing.strongest_edge_type
                    ] ||
                    selectedRing.strongest_edge_type ||
                    "—"}
                </span>
              </div>

              <div>
                <span className="text-xs text-muted-foreground block">
                  Operating threshold
                </span>
                <span className="font-semibold">
                  {ringThresholdLabel}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Ring / community overview */}

      <div>
        <div className="flex items-end justify-between gap-3 mb-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Ring-first investigation
            </p>

            <h2 className="text-xl font-semibold">
              Abuse Ring / Community Overview
            </h2>

            <p className="text-sm text-muted-foreground mt-1">
              Communities are derived from connected
              account relationships. Peak member risk is
              shown as a signal, not a separate ring-model
              score.
            </p>
          </div>

          <div className="text-right text-xs text-muted-foreground">
            {communities.length} communities
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {communities
            .slice(
              0,
              communityLimit
            )
            .map(
              (
                community,
                index
              ) => {
                const strongestType =
                  community
                    .strongestEdge
                    ?.edge_type;

                return (
                  <div
                    key={`${community.communityId}-${index}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setSelectedCommunityIndex(
                        index
                      );

                      if (
                        community.ringCandidate
                          ?.candidate_id
                      ) {
                        selectRingCandidate(
                          community.ringCandidate
                            .candidate_id
                        );
                      }
                    }}
                    onKeyDown={(
                      event
                    ) => {
                      if (
                        event.key ===
                          "Enter" ||
                        event.key ===
                          " "
                      ) {
                        event.preventDefault();

                        setSelectedCommunityIndex(
                          index
                        );
                      }
                    }}
                    className={`w-full text-left rounded-lg border bg-card p-4 transition-colors cursor-pointer ${
                      selectedCommunityIndex ===
                      index
                        ? "border-foreground ring-1 ring-foreground/10"
                        : "border-border hover:bg-accent"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-muted-foreground">
                          Abuse Community #
                          {index + 1}
                        </p>

                        <p className="font-semibold mt-1">
                          {
                            community
                              .members
                              .length
                          }{" "}
                          connected accounts
                        </p>
                      </div>

                      <span className="text-xs font-medium rounded-full border border-border px-2 py-1">
                        {community.ringCandidate
                          ? `${(
                              Number(
                                community.ringScore ||
                                  0
                              ) * 100
                            ).toFixed(2)}% ring`
                          : community.peak
                          ? `${(
                              Number(
                                community
                                  .peak
                                  .proba ||
                                  0
                              ) * 100
                            ).toFixed(2)}% member`
                          : "No score"}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 mt-4 text-xs">
                      <div>
                        <span className="text-muted-foreground block">
                          Flagged members
                        </span>

                        <span className="font-semibold">
                          {
                            community
                              .flaggedMembers
                              .length
                          }
                        </span>
                      </div>

                      <div>
                        <span className="text-muted-foreground block">
                          Ring risk
                        </span>

                        <span className="font-semibold">
                          {community.ringCandidate
                            ? `${(
                                Number(
                                  community.ringScore ||
                                    0
                                ) * 100
                              ).toFixed(1)}%`
                            : "—"}
                        </span>
                      </div>

                      <div>
                        <span className="text-muted-foreground block">
                          Internal links
                        </span>

                        <span className="font-semibold">
                          {
                            community
                              .memberLinks
                          }
                        </span>
                      </div>

                      <div>
                        <span className="text-muted-foreground block">
                          Strongest edge
                        </span>

                        <span className="font-semibold">
                          {strongestType
                            ? EDGE_LABELS[
                                strongestType
                              ] ||
                              strongestType
                            : "—"}
                        </span>
                      </div>

                      <div>
                        <span className="text-muted-foreground block">
                          Edge weight
                        </span>

                        <span className="font-semibold">
                          {community
                            .strongestEdge
                            ?.weight !=
                          null
                            ? Number(
                                community
                                  .strongestEdge
                                  .weight
                              ).toFixed(
                                2
                              )
                            : "—"}
                        </span>
                      </div>
                    </div>

                    {community.strongestEdge && (
                      <div className="mt-4 rounded-md border border-border bg-muted/30 p-3">
                        <p className="text-xs font-medium">
                          Strongest relationship
                        </p>

                        <p className="text-xs text-muted-foreground mt-1">
                          {
                            EDGE_LABELS[
                              community
                                .strongestEdge
                                .edge_type
                            ] ||
                              community
                                .strongestEdge
                                .edge_type
                          }
                        </p>

                        <p className="text-xs text-muted-foreground">
                          {String(
                            getEdgeEndpointId(
                              community
                                .strongestEdge
                                .source
                            ) || "—"
                          )}{" "}
                          →{" "}
                          {String(
                            getEdgeEndpointId(
                              community
                                .strongestEdge
                                .target
                            ) || "—"
                          )}
                        </p>
                      </div>
                    )}

                    {community.peak && (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();

                          navigate(
                            `/investigations/${community.peak.account_id}`
                          );
                        }}
                        className="mt-4 text-xs underline underline-offset-4"
                      >
                        Investigate highest-risk member ·{" "}
                        {
                          community
                            .peak
                            .account_id
                        }
                      </button>
                    )}
                  </div>
                );
              }
            )}
        </div>

        {/* Community count selector */}

        {communities.length > 3 && (
          <div className="mt-4 flex items-center gap-2">
            <label
              htmlFor="community-limit"
              className="text-sm text-muted-foreground"
            >
              Highlight top
            </label>

            <select
              id="community-limit"
              value={
                communityLimit
              }
              onChange={(e) =>
                setCommunityLimit(
                  Number(
                    e.target.value
                  )
                )
              }
              className="border border-border rounded-md px-3 py-2 text-sm bg-background"
            >
              <option value={3}>
                3 communities
              </option>

              <option value={6}>
                6 communities
              </option>

              <option value={15}>
                15 communities
              </option>
            </select>
          </div>
        )}

        {/* Selected community */}

        {selectedCommunity && (
          <div className="mt-4 rounded-lg border border-border bg-muted/20 p-4">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Selected ring
                </p>

                <h3 className="text-base font-semibold mt-1">
                  Community #
                  {selectedCommunityIndex +
                    1}{" "}
                  ·{" "}
                  {
                    selectedCommunity
                      .members
                      .length
                  }{" "}
                  accounts
                </h3>

                <p className="text-xs text-muted-foreground mt-1">
                  {
                    selectedCommunity
                      .flaggedMembers
                      .length
                  }{" "}
                  flagged members ·{" "}
                  {
                    selectedCommunity
                      .memberLinks
                  }{" "}
                  internal relationships
                </p>

                {selectedCommunity.ringCandidate && (
                  <p className="text-xs text-muted-foreground mt-2">
                    Ring model:{" "}
                    <span className="font-semibold text-foreground">
                      {(
                        Number(
                          selectedCommunity.ringScore ||
                            0
                        ) * 100
                      ).toFixed(1)}
                      %
                    </span>
                    {" · "}
                    {selectedCommunity.ringTier}
                    {" · "}
                    {selectedCommunity.ringAction}
                  </p>
                )}
              </div>

              {selectedCommunity.peak && (
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      `/investigations/${selectedCommunity.peak.account_id}`
                    )
                  }
                  className="border border-border rounded-md px-3 py-2 text-xs hover:bg-accent whitespace-nowrap"
                >
                  Investigate highest-risk member →
                </button>
              )}
            </div>

            {selectedCommunity.strongestEdge && (
              <div className="mt-3 rounded-md border border-border bg-background p-3">
                <p className="text-xs font-medium">
                  Strongest configured relationship
                </p>

                <p className="text-sm font-semibold mt-1">
                  {
                    EDGE_LABELS[
                      selectedCommunity
                        .strongestEdge
                        .edge_type
                    ] ||
                      selectedCommunity
                        .strongestEdge
                        .edge_type
                  }
                </p>

                <p className="text-xs text-muted-foreground mt-1">
                  {String(
                    getEdgeEndpointId(
                      selectedCommunity
                        .strongestEdge
                        .source
                    ) || "—"
                  )}{" "}
                  →{" "}
                  {String(
                    getEdgeEndpointId(
                      selectedCommunity
                        .strongestEdge
                        .target
                    ) || "—"
                  )}{" "}
                  · weight{" "}
                  {Number(
                    selectedCommunity
                      .strongestEdge
                      .weight || 0
                  ).toFixed(2)}
                </p>

                <p className="text-2xs text-muted-foreground mt-2">
                  This is the strongest configured
                  relationship weight in the selected ring;
                  it prioritizes evidence for review and does
                  not establish abuse by itself.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Controls */}

      <div className="flex flex-col md:flex-row gap-3 md:items-center">
        <input
          type="text"
          placeholder="Search account..."
          value={searchTerm}
          onChange={(e) =>
            setSearchTerm(
              e.target.value
            )
          }
          className="border border-border rounded-md px-3 py-2 text-sm bg-background flex-1"
        />

        <div className="flex gap-2 flex-wrap">
          {[
            "ALL",
            ...Object.keys(
              EDGE_LABELS
            ),
          ].map(
            (filter) => (
              <button
                key={filter}
                type="button"
                onClick={() =>
                  setEdgeFilter(
                    filter
                  )
                }
                className={`px-3 py-1 rounded-full text-sm ${
                  edgeFilter ===
                  filter
                    ? "bg-foreground text-background"
                    : "border border-border text-muted-foreground hover:bg-accent"
                }`}
              >
                {filter ===
                "ALL"
                  ? "All"
                  : EDGE_LABELS[
                      filter
                    ]}
              </button>
            )
          )}
        </div>
      </div>

      {/* Zoom controls */}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={zoomOut}
          className="border border-border rounded px-2 py-1 text-sm"
        >
          −
        </button>

        <button
          type="button"
          onClick={zoomIn}
          className="border border-border rounded px-2 py-1 text-sm"
        >
          +
        </button>

        <button
          type="button"
          onClick={resetZoom}
          className="border border-border rounded px-2 py-1 text-sm"
        >
          Reset
        </button>
      </div>

      {/* Force graph */}

      <div
        ref={setGraphBox}
        className="border border-border rounded-lg bg-card overflow-hidden"
        style={{
          height: "70vh",
        }}
      >
        {!showGraph && (
          <div
            role="status"
            className="flex h-full items-center justify-center text-sm text-muted-foreground"
          >
            Arranging the graph…
          </div>
        )}

        {showGraph && (
        <ForceGraph2D
          ref={fgRef}
          width={graphSize.width}
          height={graphSize.height}
          graphData={graphData}

          /*
           * Community backgrounds are rendered before
           * nodes and links.
           */
          onRenderFramePre={(
            ctx,
            globalScale
          ) => {
            paletteRef.current = readPalette();

            drawCommunityBackgrounds(
              ctx,
              globalScale
            );
          }}

          nodeLabel={(node) => {
            const deg =
              degrees[node.id] ||
              0;

            const focus =
              node.is_focus
                ? "Flagged Account"
                : "Linked Account";

            const communityIndex =
              communityByNode.get(
                String(node.id)
              );

            const communityText =
              communityIndex !=
              null
                ? `<br>Community #${
                    communityIndex +
                    1
                  }`
                : "";

            return `${node.id}<br>${focus}<br>Connections: ${deg}${communityText}`;
          }}

          nodeRelSize={4}

          nodeVal={(node) =>
            Math.max(
              1,
              degrees[
                node.id
              ] || 1
            )
          }

          /*
           * Base node color.
           */
          nodeColor={(node) => {
            const communityIndex =
              communityByNode.get(
                String(node.id)
              );

            if (
              communityIndex !=
              null
            ) {
              return COMMUNITY_COLORS[
                communityIndex %
                  COMMUNITY_COLORS.length
              ];
            }

            return node.is_focus
              ? "#000000"
              : "#888888";
          }}

          /*
           * Custom node rendering.
           */
          nodeCanvasObject={(
            node,
            ctx,
            globalScale
          ) => {
            const { isDark, primary, muted } =
              paletteRef.current || readPalette();

            const deg =
              degrees[
                node.id
              ] || 1;

            const communityIndex =
              communityByNode.get(
                String(node.id)
              );

            const radius =
              Math.max(
                5,
                deg * 1.5
              );

            let nodeFill;

            if (
              communityIndex !=
              null
            ) {
              nodeFill =
                COMMUNITY_COLORS[
                  communityIndex %
                    COMMUNITY_COLORS.length
                ];
            } else {
              nodeFill =
                node.is_focus
                  ? primary
                  : muted;
            }

            const showDetail =
              globalScale >= DETAIL_ZOOM;

            /*
             * Shadow (zoomed in only).
             */
            if (showDetail) {
              ctx.beginPath();

              ctx.arc(
                node.x,
                node.y + 2,
                radius,
                0,
                2 * Math.PI,
                false
              );

              ctx.fillStyle =
                "rgba(0,0,0,0.15)";

              ctx.fill();
            }

            /*
             * Main circle.
             */
            ctx.beginPath();

            ctx.arc(
              node.x,
              node.y,
              radius,
              0,
              2 * Math.PI,
              false
            );

            const isSelected =
              selectedMemberSet.has(
                String(node.id)
              );

            const isHighlighted =
              communityIndex !=
              null;

            ctx.globalAlpha =
              isSelected
                ? 1
                : isHighlighted
                ? 0.38
                : 0.22;

            ctx.fillStyle =
              nodeFill;

            ctx.fill();

            ctx.globalAlpha =
              1;

            /*
             * Border.
             */
            ctx.strokeStyle =
              isDark
                ? "#ffffff"
                : "#000000";

            ctx.lineWidth =
              1.2 / globalScale;

            ctx.stroke();

            /*
             * Label (zoomed in, selected community, or hovered).
             */
            if (
              !showDetail &&
              !isSelected &&
              highlightId !== node.id
            ) {
              return;
            }

            const fontSize =
              Math.min(
                11,
                8 / globalScale
              );

            ctx.font = `${fontSize}px Archivo, sans-serif`;

            ctx.textAlign =
              "center";

            ctx.textBaseline =
              "top";

            ctx.fillStyle =
              isDark
                ? "#ffffff"
                : "#000000";

            ctx.fillText(
              String(node.id),
              node.x,
              node.y +
                radius +
                3
            );
          }}

          /*
           * Link colors.
           */
          linkColor={(link) => {
            const source =
              getEdgeEndpointId(
                link.source
              );

            const target =
              getEdgeEndpointId(
                link.target
              );

            const sourceCommunity =
              communityByNode.get(
                String(source)
              );

            const targetCommunity =
              communityByNode.get(
                String(target)
              );

            /*
             * Internal community links use
             * the community color.
             */
            if (
              sourceCommunity !=
                null &&
              sourceCommunity ===
                targetCommunity
            ) {
              return COMMUNITY_COLORS[
                sourceCommunity %
                  COMMUNITY_COLORS.length
              ];
            }

            return (
              EDGE_COLORS[
                link.edge_type
              ] ||
              "#aaaaaa"
            );
          }}

          linkLineDash={(link) => {
            const source =
              getEdgeEndpointId(
                link.source
              );

            const target =
              getEdgeEndpointId(
                link.target
              );

            return selectedMemberSet.has(
              String(source)
            ) &&
              selectedMemberSet.has(
                String(target)
              )
              ? []
              : [3, 3];
          }}

          linkWidth={(link) => {
            const source =
              getEdgeEndpointId(
                link.source
              );

            const target =
              getEdgeEndpointId(
                link.target
              );

            const sourceCommunity =
              communityByNode.get(
                String(source)
              );

            const targetCommunity =
              communityByNode.get(
                String(target)
              );

            const sameCommunity =
              sourceCommunity !=
                null &&
              targetCommunity !=
                null &&
              sourceCommunity ===
                targetCommunity;

            const hovered =
              highlightId ===
                source ||
              highlightId ===
                target;

            const selectedEdge =
              selectedMemberSet.has(
                String(source)
              ) &&
              selectedMemberSet.has(
                String(target)
              );

            if (hovered) {
              return 2.5;
            }

            if (
              selectedEdge
            ) {
              return 2.6;
            }

            if (
              sameCommunity
            ) {
              return 1.5;
            }

            return 1;
          }}

          linkDirectionalArrowLength={
            0
          }

          onNodeClick={
            handleNodeClick
          }

          onNodeHover={
            handleNodeHover
          }

          warmupTicks={
            firstLayoutDone ? 0 : LAYOUT_WARMUP_TICKS
          }
          cooldownTicks={LAYOUT_COOLDOWN_TICKS}
          d3AlphaDecay={LAYOUT_ALPHA_DECAY}
          onEngineTick={() => {
            // Frame the pre-computed layout on the very first painted tick.
            if (!initialFitDone.current && fgRef.current) {
              initialFitDone.current = true;
              fgRef.current.zoomToFit(0, 40);
              setFirstLayoutDone(true);
            }
          }}
          onEngineStop={() => {
            // One gentle re-fit once the first layout has settled.
            if (!settledFitDone.current && fgRef.current) {
              settledFitDone.current = true;
              fgRef.current.zoomToFit(400, 40);
            }
          }}
        />
        )}
      </div>

      {/* Legend */}

      <div className="flex flex-wrap gap-3">
        {Object.entries(
          EDGE_LABELS
        ).map(
          ([key, label]) => (
            <div
              key={key}
              className="flex items-center gap-2"
            >
              <span
                className="inline-block w-3 h-3 rounded-full"
                style={{
                  backgroundColor:
                    EDGE_COLORS[
                      key
                    ],
                }}
              />

              <span className="text-xs text-muted-foreground">
                {label}
              </span>
            </div>
          )
        )}
      </div>
    </div>
  );
}