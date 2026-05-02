import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TrendingUp, Lock, User as UserIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (session) navigate({ to: "/dashboard" });
  }, [session, navigate]);

  const logLogin = async (userId: string) => {
    try {
      const ua = navigator.userAgent;
      const device = /Mobile/i.test(ua) ? "Mobile" : "Desktop";
      await supabase.from("login_logs").insert({
        user_id: userId,
        ip_address: "—",
        device,
        user_agent: ua,
      });
    } catch {
      // Best-effort logging only; never block sign-in.
    }
  };

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const u = String(fd.get("username") || username).trim();
    const p = String(fd.get("password") || password);
    setUsername(u);
    setPassword(p);
    if (!u || !p) {
      toast.error("Enter username and password");
      return;
    }
    setLoading(true);
    try {
      const email = u.includes("@") ? u : `${u.toLowerCase()}@apex.local`;
      const { data, error } = await supabase.auth.signInWithPassword({ email, password: p });
      if (error) throw error;
      if (!data.user) throw new Error("Login failed");
      if (data.session) {
        await supabase.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("is_active")
        .eq("id", data.user.id)
        .single();

      if (!profile?.is_active) {
        await supabase.auth.signOut();
        throw new Error("Account is deactivated");
      }

      void logLogin(data.user.id);
      toast.success("Welcome back");
      await navigate({ to: "/dashboard", replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10 overflow-hidden">
      <div className="absolute inset-0 gradient-glow" />
      <div className="absolute inset-0 opacity-[0.03] [background-image:linear-gradient(var(--color-foreground)_1px,transparent_1px),linear-gradient(90deg,var(--color-foreground)_1px,transparent_1px)] [background-size:32px_32px]" />

      <div className="relative w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <div className="flex items-center gap-2.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl gradient-primary shadow-glow">
              <TrendingUp className="h-6 w-6 text-primary-foreground" strokeWidth={2.5} />
            </div>
            <div className="text-2xl font-bold tracking-tight font-display">
              APEX<span className="text-primary">.</span>EX
            </div>
          </div>
          <p className="text-sm text-muted-foreground">Cricket Trading Terminal</p>
        </div>

        <div className="rounded-2xl gradient-card border border-border/50 p-8 shadow-card backdrop-blur">
          <div className="mb-6">
            <h1 className="text-xl font-semibold">Sign in</h1>
            <p className="mt-1 text-sm text-muted-foreground">Authorized personnel only</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <div className="relative">
                <UserIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="username"
                  name="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="superadmin"
                  className="pl-9 font-mono"
                  autoComplete="username"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  name="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pl-9 font-mono"
                  autoComplete="current-password"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full gradient-primary font-semibold text-primary-foreground hover:opacity-90"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign In"}
            </Button>
          </form>

          <div className="mt-6 rounded-lg border border-border/50 bg-muted/30 p-3 text-xs text-muted-foreground">
            <strong className="text-foreground">No public sign-up.</strong> Contact your upline
            to receive credentials.
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground font-mono">
          v1.0 · all activity is logged
        </p>
      </div>
    </div>
  );
}
