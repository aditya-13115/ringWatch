import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, RotateCw } from "lucide-react";

import { getQueue } from "../api/queue";
import { getAccount } from "../api/account";
import Badge from "../components/Badge";
import Card from "../components/Card";
import Segmented from "../components/Segmented";
import AccountDrawer from "../components/queue/AccountDrawer";
import { ACTION_SHORT, TIERS, TIER_ORDER } from "../constants";

const PAGE_SIZES = [10, 25, 50, 100];
const STAGGER_CAP = 12;

export default function Dashboard() {
  const [queue, setQueue] = useState([]);
  const [totalFlagged, setTotalFlagged] = useState(0);
  const [limit, setLimit] = useState(10);
  const [tierFilter, setTierFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [openId, setOpenId] = useState(null);
  const [details, setDetails] = useState({});

  useEffect(() => {
    let cancelled = false;

    // Fetch once. Changing the page size or tier only filters rows that are
    // already loaded; it never re-downloads the queue.
    getQueue(1000)
      .then((data) => {
        if (cancelled) return;
        setQueue(Array.isArray(data?.accounts) ? data.accounts : []);
        setTotalFlagged(Number(data?.total ?? 0));
      })
      .catch((e) => {
        if (!cancelled) setError(e.message || "Failed to load the queue");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const retryQueue = () => {
    setLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  };

  const loadDetail = useCallback((id) => {
    setDetails((d) => ({ ...d, [id]: { status: "loading" } }));
    getAccount(id)
      .then((data) => setDetails((d) => ({ ...d, [id]: { status: "ready", data } })))
      .catch((e) => setDetails((d) => ({ ...d, [id]: { status: "error", error: e.message || "request failed" } })));
  }, []);

  const toggleRow = (id) => {
    const opening = openId !== id;
    setOpenId(opening ? id : null);
    if (opening && (!details[id] || details[id].status === "error")) loadDetail(id);
  };

  const counts = useMemo(() => {
    const c = { ALL: queue.length };
    for (const t of TIER_ORDER) c[t] = 0;
    for (const a of queue) if (c[a.risk_tier] != null) c[a.risk_tier] += 1;
    return c;
  }, [queue]);

  const filteredQueue = tierFilter === "ALL" ? queue : queue.filter((a) => a.risk_tier === tierFilter);
  const visibleQueue = filteredQueue.slice(0, limit);

  const tierOptions = [
    { value: "ALL", label: "All", count: counts.ALL },
    ...TIER_ORDER.map((t) => ({ value: t, label: TIERS[t].label, count: counts[t] })),
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="page-title">Investigation queue</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {loading ? "Loading flagged accounts…" : `${totalFlagged.toLocaleString("en-IN")} accounts flagged by the V4 ensemble, highest risk first.`}
            {!loading && totalFlagged > queue.length && ` The top ${queue.length.toLocaleString("en-IN")} are loaded for fast filtering.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Segmented ariaLabel="Filter by risk tier" options={tierOptions} value={tierFilter} onChange={setTierFilter} />
          <Segmented
            ariaLabel="Rows to show"
            options={PAGE_SIZES.map((n) => ({ value: n, label: `${n}` }))}
            value={limit}
            onChange={setLimit}
          />
        </div>
      </div>

      {error ? (
        <Card className="flex flex-col items-start gap-3 p-6">
          <p className="font-semibold">The queue couldn't be loaded.</p>
          <p className="text-sm text-muted-foreground">{error}. Check that the API is running, then try again.</p>
          <button
            type="button"
            onClick={retryQueue}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:brightness-110"
          >
            <RotateCw className="h-4 w-4" /> Try again
          </button>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="max-h-[calc(100dvh-240px)] overflow-auto [contain:paint]">
            <table className="w-full min-w-[720px] border-collapse">
              <thead className="sticky top-0 z-10 bg-card">
                <tr className="border-b border-border text-left text-2xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  <th scope="col" className="w-14 px-4 py-3">#</th>
                  <th scope="col" className="px-4 py-3">Account</th>
                  <th scope="col" className="px-4 py-3">Risk score</th>
                  <th scope="col" className="px-4 py-3">Tier</th>
                  <th scope="col" className="px-4 py-3">Action</th>
                  <th scope="col" className="w-12 px-2 py-3"><span className="sr-only">Details</span></th>
                </tr>
              </thead>

              <tbody>
                {loading &&
                  Array.from({ length: 8 }, (_, i) => (
                    <tr key={`sk-${i}`} className="border-b border-border">
                      {[24, 72, 140, 64, 96, 16].map((w, j) => (
                        <td key={j} className="px-4 py-4">
                          <div className="h-3 animate-pulse rounded-sm bg-muted" style={{ width: w }} />
                        </td>
                      ))}
                    </tr>
                  ))}

                {!loading &&
                  visibleQueue.map((account, i) => {
                    const id = account.account_id;
                    const open = openId === id;
                    const tier = TIERS[account.risk_tier] || TIERS.LOW;
                    const p = Math.max(0, Math.min(1, Number(account.proba) || 0));
                    return (
                      <Fragment key={id}>
                        <tr
                          className={`row-deal cursor-pointer border-b border-border transition-colors hover:bg-accent/60 ${open ? "bg-accent/60" : ""}`}
                          style={{ animationDelay: `${Math.min(i, STAGGER_CAP) * 35}ms` }}
                          onClick={() => toggleRow(id)}
                        >
                          <td className="px-4 py-3 text-sm tabular-nums text-muted-foreground">{account.rank}</td>
                          <td className="px-4 py-3">
                            <Link
                              to={`/investigations/${id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="font-mono text-sm font-medium underline-offset-4 hover:text-primary hover:underline"
                            >
                              {id}
                            </Link>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div className="h-1 w-28 overflow-hidden bg-muted" aria-hidden="true">
                                <div className={`bar-grow h-full ${tier.bar}`} style={{ transform: `scaleX(${p})`, animationDelay: `${Math.min(i, STAGGER_CAP) * 35 + 120}ms` }} />
                              </div>
                              <span className="font-mono text-sm tabular-nums">{account.proba != null ? `${(p * 100).toFixed(2)}%` : "–"}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <Badge tier={account.risk_tier} />
                          </td>
                          <td className="px-4 py-3">
                            <span
                              title={account.recommended_action}
                              className="inline-block whitespace-nowrap rounded-sm border border-border bg-card px-2 py-1 text-xs font-medium"
                            >
                              {ACTION_SHORT[account.recommended_action] || account.recommended_action}
                            </span>
                          </td>
                          <td className="px-2 py-3 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleRow(id);
                              }}
                              aria-expanded={open}
                              aria-controls={`drawer-${id}`}
                              aria-label={`${open ? "Hide" : "Show"} why ${id} is flagged`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                            >
                              <ChevronRight className={`h-4 w-4 transition-transform duration-300 ease-settle ${open ? "rotate-90" : ""}`} />
                            </button>
                          </td>
                        </tr>
                        <tr className={open ? "border-b border-border bg-accent/30" : ""}>
                          <td colSpan={6} className="p-0">
                            {/* Content stays mounted after the first open so closing can animate; inert keeps it out of tab order. */}
                            <div id={`drawer-${id}`} className="drawer" data-open={open} inert={!open}>
                              <div>
                                {(open || details[id]) && (
                                  <AccountDrawer
                                    accountId={id}
                                    action={account.recommended_action}
                                    state={details[id]}
                                    onRetry={() => loadDetail(id)}
                                  />
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      </Fragment>
                    );
                  })}

                {!loading && visibleQueue.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center">
                      <p className="text-sm text-muted-foreground">
                        No {tierFilter === "ALL" ? "" : `${TIERS[tierFilter].label.toLowerCase()} `}accounts in the loaded queue.
                      </p>
                      {tierFilter !== "ALL" && (
                        <button
                          type="button"
                          onClick={() => setTierFilter("ALL")}
                          className="mt-3 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-semibold hover:bg-accent"
                        >
                          Show all tiers
                        </button>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {!loading && filteredQueue.length > 0 && (
            <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs text-muted-foreground">
              <span>
                Showing {visibleQueue.length} of {filteredQueue.length.toLocaleString("en-IN")}
                {tierFilter !== "ALL" ? ` ${TIERS[tierFilter].label.toLowerCase()}` : ""} accounts
              </span>
              <span className="hidden sm:inline">Click a row to see why it's flagged</span>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
