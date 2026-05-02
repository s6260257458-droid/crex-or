import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Loader2 } from "lucide-react";

export const Route = createFileRoute("/_app/matches/$matchId")({
  component: MatchDetailPage,
});

interface Match {
  id: string; team_a: string; team_b: string; league: string | null;
  status: "live" | "upcoming" | "settled"; start_time: string;
  score_a: string | null; score_b: string | null; result: string | null;
}
interface Market {
  id: string; market_type: "match_odds" | "fancy" | "session";
  name: string; back_odds: number | null; lay_odds: number | null;
  back_size: number | null; lay_size: number | null; is_open: boolean;
}

function MatchDetailPage() {
  const { matchId } = Route.useParams();
  const [match, setMatch] = useState<Match | null>(null);
  const [markets, setMarkets] = useState<Market[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [mRes, mkRes] = await Promise.all([
        supabase.from("matches").select("*").eq("id", matchId).maybeSingle(),
        supabase.from("markets").select("*").eq("match_id", matchId),
      ]);
      setMatch(mRes.data as Match | null);
      setMarkets((mkRes.data as Market[]) || []);
      setLoading(false);
    })();
  }, [matchId]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!match) {
    return (
      <div className="p-8 text-center">
        <p className="text-muted-foreground">Match not found</p>
        <Link to="/matches" className="mt-4 inline-block text-primary">← Back to matches</Link>
      </div>
    );
  }

  const matchOdds = markets.filter((m) => m.market_type === "match_odds");
  const fancy = markets.filter((m) => m.market_type === "fancy");
  const session = markets.filter((m) => m.market_type === "session");
  const isLive = match.status === "live";

  return (
    <div className="p-4 md:p-8 space-y-5">
      <Link to="/matches" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Matches
      </Link>

      <div className="rounded-xl gradient-card border border-border/50 p-5 shadow-card">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {match.league || "Cricket"}
          </span>
          {isLive && (
            <span className="flex items-center gap-1.5 rounded-full bg-destructive/15 px-2.5 py-1 text-xs font-bold text-destructive">
              <span className="h-2 w-2 rounded-full bg-destructive live-pulse" /> LIVE
            </span>
          )}
        </div>
        <div className="grid md:grid-cols-2 gap-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-lg font-bold">{match.team_a}</span>
              <span className="font-mono text-lg">{match.score_a || "—"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-lg font-bold">{match.team_b}</span>
              <span className="font-mono text-lg">{match.score_b || "—"}</span>
            </div>
          </div>
          <div className="text-sm text-muted-foreground md:text-right">
            {new Date(match.start_time).toLocaleString()}
          </div>
        </div>
      </div>

      <MarketSection title="Match Odds" markets={matchOdds} />
      <MarketSection title="Fancy Markets" markets={fancy} />
      <MarketSection title="Session Markets" markets={session} />
    </div>
  );
}

function MarketSection({ title, markets }: { title: string; markets: Market[] }) {
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        {title} <span className="ml-1 font-mono text-xs">({markets.length})</span>
      </h2>
      {markets.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
          No {title.toLowerCase()} available
        </div>
      ) : (
        <div className="space-y-2">
          {markets.map((m) => (
            <div key={m.id} className="rounded-lg gradient-card border border-border/50 p-3 shadow-card">
              <div className="flex items-center justify-between gap-3">
                <div className="font-semibold text-sm flex-1 min-w-0 truncate">{m.name}</div>
                <div className="flex gap-1.5">
                  <button
                    disabled={!m.is_open}
                    className="rounded-md bg-back/20 hover:bg-back/30 px-3 py-1.5 text-center min-w-[64px] disabled:opacity-40 disabled:cursor-not-allowed transition"
                  >
                    <div className="font-mono text-sm font-bold text-back">
                      {m.back_odds?.toFixed(2) || "—"}
                    </div>
                    <div className="text-[9px] text-back/70 font-mono">
                      {m.back_size?.toLocaleString() || "—"}
                    </div>
                  </button>
                  <button
                    disabled={!m.is_open}
                    className="rounded-md bg-lay/20 hover:bg-lay/30 px-3 py-1.5 text-center min-w-[64px] disabled:opacity-40 disabled:cursor-not-allowed transition"
                  >
                    <div className="font-mono text-sm font-bold text-lay">
                      {m.lay_odds?.toFixed(2) || "—"}
                    </div>
                    <div className="text-[9px] text-lay/70 font-mono">
                      {m.lay_size?.toLocaleString() || "—"}
                    </div>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
