import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, type Role } from "@/lib/auth-context";
import {
  MoreVertical, Plus, Lock, LockOpen,
  Power, PowerOff, Wallet, Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/users")({
  component: UsersPage,
});

interface DownlineUser {
  id: string;
  username: string;
  full_name: string | null;
  role: Role;
  credit_limit: number;
  exposure: number;
  balance: number;
  is_active: boolean;
  bet_locked: boolean;
}

function UsersPage() {
  const { profile } = useAuth();
  const [users, setUsers] = useState<DownlineUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [creditUser, setCreditUser] = useState<DownlineUser | null>(null);

  const load = async () => {
    if (!profile) return;
    setLoading(true);
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("parent_id", profile.id)
      .order("created_at", { ascending: false });
    setUsers((data as DownlineUser[]) || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [profile]);

  if (!profile || profile.role === "client") {
    return <div className="p-8 text-center text-muted-foreground">No access</div>;
  }

  // All non-client roles create clients directly (flat hierarchy)
  const childRole: Role = "client";

  const toggleField = async (u: DownlineUser, field: "is_active" | "bet_locked") => {
    const update: Partial<Pick<DownlineUser, "is_active" | "bet_locked">> = {
      [field]: !u[field],
    };
    const { error } = await supabase.from("profiles").update(update).eq("id", u.id);
    if (error) return toast.error(error.message);
    toast.success("Updated");
    load();
  };

  return (
    <div className="p-4 md:p-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Users</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage your downline · {users.length} {childRole.replace("_", " ")}
            {users.length !== 1 ? "s" : ""}
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="gradient-primary text-primary-foreground gap-2">
          <Plus className="h-4 w-4" /> New {childRole.replace("_", " ")}
        </Button>
      </div>

      {loading ? (
        <div className="flex h-32 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        </div>
      ) : users.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center">
          <p className="text-sm text-muted-foreground">No users yet · click "New" to add one</p>
        </div>
      ) : (
        <div className="rounded-xl gradient-card border border-border/50 shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">User</th>
                  <th className="px-4 py-3 text-left font-semibold">Role</th>
                  <th className="px-4 py-3 text-right font-semibold">Credit</th>
                  <th className="px-4 py-3 text-right font-semibold">Balance</th>
                  <th className="px-4 py-3 text-right font-semibold">Exposure</th>
                  <th className="px-4 py-3 text-center font-semibold">Status</th>
                  <th className="px-4 py-3 w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-muted/20 transition">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full gradient-primary text-[10px] font-bold text-primary-foreground">
                          {u.username.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-semibold">{u.username}</div>
                          {u.full_name && <div className="text-xs text-muted-foreground">{u.full_name}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                        {u.role.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{u.credit_limit.toLocaleString()}</td>
                    <td className="px-4 py-3 text-right font-mono">{u.balance.toLocaleString()}</td>
                    <td className="px-4 py-3 text-right font-mono text-warning">{u.exposure.toLocaleString()}</td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <span className={`h-2 w-2 rounded-full ${u.is_active ? "bg-success" : "bg-muted-foreground"}`} />
                        {u.bet_locked && <Lock className="h-3 w-3 text-warning" />}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem onClick={() => toggleField(u, "is_active")}>
                            {u.is_active ? <PowerOff className="mr-2 h-4 w-4" /> : <Power className="mr-2 h-4 w-4" />}
                            {u.is_active ? "Deactivate" : "Activate"}
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => toggleField(u, "bet_locked")}>
                            {u.bet_locked ? <LockOpen className="mr-2 h-4 w-4" /> : <Lock className="mr-2 h-4 w-4" />}
                            {u.bet_locked ? "Unlock Bets" : "Lock Bets"}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => setCreditUser(u)}>
                            <Wallet className="mr-2 h-4 w-4" /> Credit / Limits
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CreateUserDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        parentId={profile.id}
        childRole={childRole}
        onCreated={load}
      />
      <CreditDialog user={creditUser} onClose={() => setCreditUser(null)} onSaved={load} />
    </div>
  );
}

function CreateUserDialog({
  open, onOpenChange, parentId, childRole, onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  parentId: string;
  childRole: Role;
  onCreated: () => void;
}) {
  const prefix =
    childRole === "admin" ? "ADM" :
    childRole === "agent" ? "AGT" : "CLT";

  const genUsername = () =>
    `${prefix}${Math.floor(100000 + Math.random() * 900000)}`;

  const [username, setUsername] = useState(genUsername());
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [creditLimit, setCreditLimit] = useState("0");
  const [loading, setLoading] = useState(false);

  // Regenerate username + reset fields each time dialog opens
  useEffect(() => {
    if (open) {
      setUsername(genUsername());
      setFullName("");
      setPassword("");
      setCreditLimit("0");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-downline-user", {
        body: {
          username: username.toLowerCase(),
          full_name: fullName,
          password,
          credit_limit: Number(creditLimit) || 0,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast.success(`${childRole.replace("_", " ")} ${username} created`);
      onOpenChange(false);
      onCreated();
    } catch (err: any) {
      toast.error(err.message || "Failed to create");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create new {childRole.replace("_", " ")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label>Client ID (auto-generated)</Label>
            <div className="flex gap-2">
              <Input value={username} readOnly className="font-mono bg-muted/40" />
              <Button
                type="button"
                variant="outline"
                onClick={() => setUsername(genUsername())}
                title="Regenerate"
              >
                ↻
              </Button>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Full name</Label>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Password</Label>
            <Input type="text" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} className="font-mono" />
          </div>
          <div className="space-y-2">
            <Label>Credit limit</Label>
            <Input type="number" min="0" value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} className="font-mono" />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={loading} className="gradient-primary text-primary-foreground">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CreditDialog({ user, onClose, onSaved }: { user: DownlineUser | null; onClose: () => void; onSaved: () => void }) {
  const [credit, setCredit] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => { if (user) setCredit(user.credit_limit.toString()); }, [user]);

  const save = async () => {
    if (!user) return;
    setLoading(true);
    const { error } = await supabase.from("profiles").update({ credit_limit: Number(credit) }).eq("id", user.id);
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Credit limit updated");
    onSaved();
    onClose();
  };

  return (
    <Dialog open={!!user} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Update credit limit</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="text-sm text-muted-foreground">User: <span className="font-mono text-foreground">{user?.username}</span></div>
          <div className="space-y-2">
            <Label>Credit / Exposure limit</Label>
            <Input type="number" min="0" value={credit} onChange={(e) => setCredit(e.target.value)} className="font-mono text-lg" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={loading} className="gradient-primary text-primary-foreground">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

