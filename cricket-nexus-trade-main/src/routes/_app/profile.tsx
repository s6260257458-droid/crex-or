import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Loader2, ShieldCheck, User as UserIcon } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/profile")({
  component: ProfilePage,
});

function ProfilePage() {
  const { profile, refreshProfile } = useAuth();
  const [saving, setSaving] = useState(false);

  if (!profile) return null;

  const toggleOtp = async (val: boolean) => {
    setSaving(true);
    const { error } = await supabase.from("profiles").update({ otp_enabled: val }).eq("id", profile.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(val ? "OTP login enabled" : "OTP login disabled");
    refreshProfile();
  };

  const roleLabels: Record<string, string> = {
    super_admin: "Super Admin", admin: "Admin", agent: "Agent", client: "Client",
  };

  return (
    <div className="p-4 md:p-8 space-y-5 max-w-2xl">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Profile</h1>
        <p className="text-sm text-muted-foreground mt-1">Your account settings</p>
      </div>

      <div className="rounded-xl gradient-card border border-border/50 p-6 shadow-card">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-full gradient-primary text-xl font-bold text-primary-foreground shadow-glow">
            {profile.username.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="text-xl font-bold">{profile.username}</div>
            <div className="text-sm text-muted-foreground">{profile.full_name || "—"}</div>
            <span className="mt-1 inline-block rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
              {roleLabels[profile.role]}
            </span>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 md:grid-cols-3 gap-3">
          <Stat label="Balance" value={profile.balance} />
          <Stat label="Credit" value={profile.credit_limit} />
          <Stat label="Exposure" value={profile.exposure} />
        </div>
      </div>

      <div className="rounded-xl gradient-card border border-border/50 p-6 shadow-card">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
          Security
        </h2>

        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldCheck className="h-4 w-4 text-primary" />
              OTP login
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Require a 6-digit verification code after password entry on every sign-in.
            </p>
          </div>
          <Switch
            checked={profile.otp_enabled}
            onCheckedChange={toggleOtp}
            disabled={saving}
          />
        </div>
      </div>

      <div className="rounded-xl gradient-card border border-border/50 p-6 shadow-card">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">
          Status
        </h2>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Account active</span>
            <span className={profile.is_active ? "text-success" : "text-destructive"}>
              {profile.is_active ? "Yes" : "No"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Bet locked</span>
            <span className={profile.bet_locked ? "text-warning" : "text-success"}>
              {profile.bet_locked ? "Yes" : "No"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-muted/40 p-3">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{label}</div>
      <div className="mt-0.5 font-mono text-lg font-bold">{value.toLocaleString()}</div>
    </div>
  );
}
