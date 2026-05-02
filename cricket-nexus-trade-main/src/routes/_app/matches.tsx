import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Trophy, Clock, CheckCircle2 } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

export const Route = createFileRoute("/_app/matches")({
  component: MatchesPage,
});

interface Match {
  id: string;
  team_a: string;
  team_b: string;
  league: string | null;
  status: "live" | "upcoming" | "settled";
  start_time: string;
  score_a: string | null;
  score_b: string | null;
  result: string | null;
}

function MatchesPage() {
  const [matches, setMatches] = useState<Match[]>([]);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("matches")
        .select("*")
        .order("start_time", { ascending: true });
      setMatches((data as Match[]) || []);
    })();
  }, []);

  const live = matches.filter((m) => m.status === "live");
  const upcoming = matches.filter((m) => m.status === "upcoming");
  const settled = matches.filter((m) => m.status === "settled");

  return (
    <div className="p-4 md:p-8 space-y-5">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Cricket Matches</h1>
        <p className="text-sm text-muted-foreground mt-1">Match Odds · Fancy · Session markets</p>
      </div>

      <Tabs defaultValue="live">
        <TabsList className="bg-card border border-border/50">
          <TabsTrigger value="live" className="gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-destructive" /> Live ({live.length})
          </TabsTrigger>
          <TabsTrigger value="upcoming" className="gap-2">
            <Clock className="h-3.5 w-3.5" /> Upcoming ({upcoming.length})
          </TabsTrigger>
          <TabsTrigger value="settled" className="gap-2">
            <CheckCircle2 className="h-3.5 w-3.5" /> Settled ({settled.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="live" className="mt-4 space-y-3">
          {live.length === 0 ? <Empty label="No live matches" /> : live.map((m) => <MatchRow key={m.id} match={m} />)}
        </TabsContent>
        <TabsContent value="upcoming" className="mt-4 space-y-3">
          {upcoming.length === 0 ? <Empty label="No upcoming matches" /> : upcoming.map((m) => <MatchRow key={m.id} match={m} />)}
        </TabsContent>
        <TabsContent value="settled" className="mt-4 space-y-3">
          {settled.length === 0 ? <Empty label="No settled matches" /> : settled.map((m) => <MatchRow key={m.id} match={m} />)}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Empty({ label }: { label: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border p-12 text-center">
      <Trophy className="mx-auto h-10 w-10 text-muted-foreground" />
      <p className="mt-3 text-sm text-muted-foreground">{label}</p>
    </div>
  );
}

function MatchRow({ match }: { match: Match }) {
  const isLive = match.status === "live";
  const isSettled = match.status === "settled";
  return (
    <Link
      to="/matches/$matchId"
      params={{ matchId: match.id }}
      className="block rounded-xl gradient-card border border-border/50 p-4 shadow-card hover:border-primary/40 transition"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {match.league || "Cricket"}
          </span>
          {isLive && (
            <span className="flex items-center gap-1 rounded-full bg-destructive/15 px-2 py-0.5 text-[10px] font-bold text-destructive">
              <span className="h-1.5 w-1.5 rounded-full bg-destructive live-pulse" /> LIVE
            </span>
          )}
        </div>
        <span className="text-[10px] font-mono text-muted-foreground">
          {new Date(match.start_time).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
        </span>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold">{match.team_a}</span>
            <span className="font-mono text-sm">{match.score_a || "—"}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="font-semibold">{match.team_b}</span>
            <span className="font-mono text-sm">{match.score_b || "—"}</span>
          </div>
          {isSettled && match.result && (
            <div className="text-xs text-success font-semibold pt-1">{match.result}</div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <div className="rounded-md bg-back/20 px-2 py-2 text-center">
            <div className="text-[9px] uppercase tracking-wider text-back/80">Back</div>
            <div className="font-mono text-base font-bold text-back">
              {isSettled ? "—" : (1.5 + Math.random()).toFixed(2)}
            </div>
          </div>
          <div className="rounded-md bg-lay/20 px-2 py-2 text-center">
            <div className="text-[9px] uppercase tracking-wider text-lay/80">Lay</div>
            <div className="font-mono text-base font-bold text-lay">
              {isSettled ? "—" : (1.5 + Math.random() + 0.05).toFixed(2)}
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
