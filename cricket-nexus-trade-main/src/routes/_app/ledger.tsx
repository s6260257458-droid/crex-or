import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { ArrowDownLeft, ArrowUpRight, Loader2 } from "lucide-react";

export const Route = createFileRoute("/_app/ledger")({
  component: LedgerPage,
});

interface Entry {
  id: string;
  from_user: string | null;
  to_user: string | null;
  amount: number;
  entry_type: string;
  description: string | null;
  created_at: string;
}

function LedgerPage() {
  const { profile } = useAuth();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [usernames, setUsernames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("ledger_entries")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      const list = (data as Entry[]) || [];
      setEntries(list);

      const ids = Array.from(
        new Set(list.flatMap((e) => [e.from_user, e.to_user]).filter(Boolean) as string[])
      );
      if (ids.length) {
        const { data: profs } = await supabase
          .from("profiles")
          .select("id, username")
          .in("id", ids);
        const map: Record<string, string> = {};
        profs?.forEach((p: any) => { map[p.id] = p.username; });
        setUsernames(map);
      }
      setLoading(false);
    })();
  }, []);

  const totalIn = entries.reduce((sum, e) => sum + (e.to_user === profile?.id ? Number(e.amount) : 0), 0);
  const totalOut = entries.reduce((sum, e) => sum + (e.from_user === profile?.id ? Number(e.amount) : 0), 0);
  const net = totalIn - totalOut;

  return (
    <div className="p-4 md:p-8 space-y-5">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Ledger</h1>
        <p className="text-sm text-muted-foreground mt-1">Chip movements and P&L tracking</p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <SummaryCard label="Credits in" value={totalIn} accent="success" />
        <SummaryCard label="Debits out" value={totalOut} accent="destructive" />
        <SummaryCard label="Net" value={net} accent={net >= 0 ? "success" : "destructive"} signed />
      </div>

      <div className="rounded-xl gradient-card border border-border/50 shadow-card overflow-hidden">
        {loading ? (
          <div className="flex h-32 items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        ) : entries.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">No ledger entries yet</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">Time</th>
                  <th className="px-4 py-3 text-left font-semibold">Type</th>
                  <th className="px-4 py-3 text-left font-semibold">From → To</th>
                  <th className="px-4 py-3 text-left font-semibold">Description</th>
                  <th className="px-4 py-3 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {entries.map((e) => {
                  const incoming = e.to_user === profile?.id;
                  return (
                    <tr key={e.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground whitespace-nowrap">
                        {new Date(e.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase">
                          {e.entry_type}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {e.from_user ? usernames[e.from_user] || "—" : "—"}
                        <span className="mx-1.5 text-muted-foreground">→</span>
                        {e.to_user ? usernames[e.to_user] || "—" : "—"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground text-xs max-w-[300px] truncate">
                        {e.description || "—"}
                      </td>
                      <td className={`px-4 py-3 text-right font-mono font-semibold ${incoming ? "text-success" : "text-destructive"}`}>
                        <span className="inline-flex items-center gap-1">
                          {incoming ? <ArrowDownLeft className="h-3.5 w-3.5" /> : <ArrowUpRight className="h-3.5 w-3.5" />}
                          {Number(e.amount).toLocaleString()}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCard({ label, value, accent, signed }: { label: string; value: number; accent: "success" | "destructive"; signed?: boolean }) {
  const color = accent === "success" ? "text-success" : "text-destructive";
  return (
    <div className="rounded-xl gradient-card border border-border/50 p-4 shadow-card">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{label}</div>
      <div className={`mt-1 font-mono text-lg md:text-2xl font-bold ${color}`}>
        {signed && value >= 0 ? "+" : ""}{value.toLocaleString()}
      </div>
    </div>
  );
}
