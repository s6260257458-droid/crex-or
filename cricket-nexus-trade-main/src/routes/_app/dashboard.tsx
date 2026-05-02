import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import {
  TrendingUp, TrendingDown, Trophy, Users as UsersIcon,
  Activity, DollarSign, Lock,
} from "lucide-react";

export const Route = createFileRoute("/_app/dashboard")({
  component: DashboardPage,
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
}

function DashboardPage() {
  const { profile } = useAuth();
  const [matches, setMatches] = useState<Match[]>([]);
  const [downlineCount, setDownlineCount] = useState(0);
  const [todayPnl, setTodayPnl] = useState(0);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("matches")
        .select("*")
        .order("start_time", { ascending: true })
        .limit(8);
      setMatches((data as Match[]) || []);

      if (profile && profile.role !== "client") {
        const { count } = await supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("parent_id", profile.id);
        setDownlineCount(count || 0);
      }

      const since = new Date();
      since.setHours(0, 0, 0, 0);
      const { data: ledger } = await supabase
        .from("ledger_entries")
        .select("amount, entry_type, to_user, from_user")
        .gte("created_at", since.toISOString());
      let pnl = 0;
      ledger?.forEach((e: any) => {
        if (e.to_user === profile?.id) pnl += Number(e.amount);
        if (e.from_user === profile?.id) pnl -= Number(e.amount);
      });
      setTodayPnl(pnl);
    })();
  }, [profile]);

  const live = matches.filter((m) => m.status === "live");
  const upcoming = matches.filter((m) => m.status === "upcoming");
  const settled = matches.filter((m) => m.status === "settled");

  return (
    <div className="p-4 md:p-8 space-y-6">
      {/* Greeting */}
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
          Good {greeting()}, <span className="text-primary">{profile?.username}</span>
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Live cricket trading dashboard · {new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
        </p>
      </div>

      {/* Stat tiles */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <StatCard
          label="Balance"
          value={profile?.balance.toLocaleString() || "0"}
          icon={DollarSign}
          accent="primary"
        />
        <StatCard
          label="Exposure"
          value={profile?.exposure.toLocaleString() || "0"}
          icon={Lock}
          accent="warning"
        />
        <StatCard
          label="Today P&L"
          value={`${todayPnl >= 0 ? "+" : ""}${todayPnl.toLocaleString()}`}
          icon={todayPnl >= 0 ? TrendingUp : TrendingDown}
          accent={todayPnl >= 0 ? "success" : "destructive"}
        />
        <StatCard
          label={profile?.role === "client" ? "Credit Limit" : "Downline"}
          value={profile?.role === "client" ? profile.credit_limit.toLocaleString() : downlineCount.toString()}
          icon={profile?.role === "client" ? Activity : UsersIcon}
          accent="default"
        />
      </div>

      {/* Live matches */}
      {live.length > 0 && (
        <section>
          <SectionHeader
            label="Live"
            count={live.length}
            badge={<span className="ml-2 flex items-center gap-1.5 text-xs text-success"><span className="h-1.5 w-1.5 rounded-full bg-success live-pulse" /> ON AIR</span>}
          />
          <div className="grid gap-3 md:grid-cols-2">
            {live.map((m) => <MatchCard key={m.id} match={m} />)}
          </div>
        </section>
      )}

      {/* Upcoming */}
      {upcoming.length > 0 && (
        <section>
          <SectionHeader label="Upcoming" count={upcoming.length} />
          <div className="grid gap-3 md:grid-cols-2">
            {upcoming.slice(0, 4).map((m) => <MatchCard key={m.id} match={m} />)}
          </div>
        </section>
      )}

      {/* Settled */}
      {settled.length > 0 && (
        <section>
          <SectionHeader label="Settled" count={settled.length} />
          <div className="grid gap-3 md:grid-cols-2">
            {settled.slice(0, 4).map((m) => <MatchCard key={m.id} match={m} />)}
          </div>
        </section>
      )}

      {matches.length === 0 && (
        <div className="rounded-xl border border-dashed border-border p-12 text-center">
          <Trophy className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">No matches available yet</p>
        </div>
      )}
    </div>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "morning" : h < 18 ? "afternoon" : "evening";
}

function SectionHeader({ label, count, badge }: { label: string; count: number; badge?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </h2>
      <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[10px] font-mono">{count}</span>
      {badge}
    </div>
  );
}

function StatCard({
  label, value, icon: Icon, accent,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: "primary" | "warning" | "success" | "destructive" | "default";
}) {
  const colors: Record<string, string> = {
    primary: "text-primary",
    warning: "text-warning",
    success: "text-success",
    destructive: "text-destructive",
    default: "text-foreground",
  };
  return (
    <div className="rounded-xl gradient-card border border-border/50 p-4 shadow-card">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
          {label}
        </span>
        <Icon className={`h-4 w-4 ${colors[accent]}`} />
      </div>
      <div className={`font-mono text-xl md:text-2xl font-bold ${colors[accent]}`}>
        {value}
      </div>
    </div>
  );
}

function MatchCard({ match }: { match: Match }) {
  const isLive = match.status === "live";
  const isSettled = match.status === "settled";
  return (
    <a
      href={`/matches/${match.id}`}
      className="block rounded-xl gradient-card border border-border/50 p-4 shadow-card transition hover:border-primary/40"
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          {match.league || "Cricket"}
        </span>
        {isLive && (
          <span className="flex items-center gap-1 rounded-full bg-destructive/15 px-2 py-0.5 text-[10px] font-bold text-destructive">
            <span className="h-1.5 w-1.5 rounded-full bg-destructive live-pulse" /> LIVE
          </span>
        )}
        {isSettled && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
            FT
          </span>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-sm">{match.team_a}</span>
          <span className="font-mono text-sm">{match.score_a || "—"}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="font-semibold text-sm">{match.team_b}</span>
          <span className="font-mono text-sm">{match.score_b || "—"}</span>
        </div>
      </div>

      {/* Match odds preview */}
      <div className="mt-3 grid grid-cols-2 gap-1.5">
        <div className="rounded-md bg-back/20 px-2 py-1.5 text-center">
          <div className="text-[9px] uppercase tracking-wider text-back/80">Back</div>
          <div className="font-mono text-sm font-bold text-back">
            {isSettled ? "—" : (1.5 + Math.random()).toFixed(2)}
          </div>
        </div>
        <div className="rounded-md bg-lay/20 px-2 py-1.5 text-center">
          <div className="text-[9px] uppercase tracking-wider text-lay/80">Lay</div>
          <div className="font-mono text-sm font-bold text-lay">
            {isSettled ? "—" : (1.5 + Math.random() + 0.05).toFixed(2)}
          </div>
        </div>
      </div>
    </a>
  );
}
