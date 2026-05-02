import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Monitor, Smartphone, Loader2 } from "lucide-react";

export const Route = createFileRoute("/_app/login-logs")({
  component: LoginLogsPage,
});

interface LogRow {
  id: string;
  user_id: string;
  ip_address: string | null;
  device: string | null;
  user_agent: string | null;
  login_at: string;
}

function LoginLogsPage() {
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [usernames, setUsernames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("login_logs")
        .select("*")
        .order("login_at", { ascending: false })
        .limit(200);
      const list = (data as LogRow[]) || [];
      setLogs(list);
      const ids = Array.from(new Set(list.map((l) => l.user_id)));
      if (ids.length) {
        const { data: profs } = await supabase.from("profiles").select("id, username").in("id", ids);
        const map: Record<string, string> = {};
        profs?.forEach((p: any) => { map[p.id] = p.username; });
        setUsernames(map);
      }
      setLoading(false);
    })();
  }, []);

  return (
    <div className="p-4 md:p-8 space-y-5">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Login Logs</h1>
        <p className="text-sm text-muted-foreground mt-1">All sign-in activity</p>
      </div>

      <div className="rounded-xl gradient-card border border-border/50 shadow-card overflow-hidden">
        {loading ? (
          <div className="flex h-32 items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </div>
        ) : logs.length === 0 ? (
          <div className="p-12 text-center text-sm text-muted-foreground">No login activity yet</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">Time</th>
                  <th className="px-4 py-3 text-left font-semibold">User</th>
                  <th className="px-4 py-3 text-left font-semibold">Device</th>
                  <th className="px-4 py-3 text-left font-semibold">IP</th>
                  <th className="px-4 py-3 text-left font-semibold">User Agent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-muted/20">
                    <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                      {new Date(l.login_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                    </td>
                    <td className="px-4 py-3 font-mono">{usernames[l.user_id] || "—"}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-xs">
                        {l.device === "Mobile" ? <Smartphone className="h-3.5 w-3.5" /> : <Monitor className="h-3.5 w-3.5" />}
                        {l.device || "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{l.ip_address || "—"}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground max-w-[400px] truncate">
                      {l.user_agent || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
