import { Link } from "react-router-dom";
import { ArrowRight, RotateCw } from "lucide-react";
import { edgeLabel, inr, readableSignals } from "../../utils/format";

// Expanded queue row: why this account is in the queue, from
// GET /api/accounts/{id}. `state` is { status: "loading" | "ready" | "error", data?, error? }.
export default function AccountDrawer({ accountId, action, state, onRetry }) {
  if (!state || state.status === "loading") {
    return (
      <div className="grid gap-4 px-4 pb-5 pt-1 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="space-y-2">
            <div className="h-3 w-24 animate-pulse rounded-sm bg-muted" />
            <div className="h-4 w-40 animate-pulse rounded-sm bg-muted" />
          </div>
        ))}
        <span className="sr-only">Loading case details</span>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="flex flex-wrap items-center gap-3 px-4 pb-5 pt-1 text-sm">
        <span className="text-destructive">Couldn't load details for {accountId}: {state.error}</span>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-semibold hover:bg-accent"
        >
          <RotateCw className="h-3.5 w-3.5" /> Try again
        </button>
      </div>
    );
  }

  const d = state.data || {};
  const facts = d.observed_facts || {};
  const graph = d.graph_evidence || {};
  const signals = readableSignals(d.top_shap_features);
  const refunds = Number(facts.total_refunds ?? 0);

  return (
    <div className="px-4 pb-5 pt-1">
      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="text-xs text-muted-foreground">Recommended action</dt>
          <dd className="mt-1 text-sm font-medium">{d.recommended_action || action}</dd>
          <dd className="mt-0.5 text-xs text-muted-foreground">Set by the policy rules, not the AI</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Strongest link</dt>
          <dd className="mt-1 text-sm font-medium">
            {edgeLabel(graph.strongest_edge_type)}
            {graph.strongest_edge_target && (
              <>
                {" "}with <span className="font-mono">{graph.strongest_edge_target}</span>
              </>
            )}
          </dd>
          <dd className="mt-0.5 text-xs text-muted-foreground">{graph.total_graph_links ?? 0} graph links in total</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Orders and refunds</dt>
          <dd className="mt-1 text-sm font-medium">
            {facts.total_orders ?? 0} orders worth {inr(facts.total_amount ?? 0)}
          </dd>
          <dd className="mt-0.5 text-xs text-muted-foreground">
            {refunds} {refunds === 1 ? "refund" : "refunds"}
            {refunds > 0 ? ` (${inr(facts.total_refund_amount)})` : ""}, return rate {Math.round(Number(facts.return_rate ?? 0) * 100)}%
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Top model signals</dt>
          <dd className="mt-1.5 flex flex-wrap gap-1.5">
            {signals.length ? (
              signals.map((s, i) => (
                <span
                  key={s}
                  className="row-deal rounded-sm border border-border bg-card px-1.5 py-0.5 font-mono text-2xs"
                  style={{ animationDelay: `${i * 60}ms` }}
                >
                  {s}
                </span>
              ))
            ) : (
              <span className="text-sm text-muted-foreground">None recorded</span>
            )}
          </dd>
        </div>
      </dl>
      <Link
        to={`/investigations/${accountId}`}
        className="group mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
      >
        Open case file
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </div>
  );
}
