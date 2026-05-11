import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard, ClipboardCheck, BarChart3, Download, Settings as SettingsIcon,
  Sparkles, LogOut, RefreshCw, Check, X, FileSpreadsheet, Calendar,
  Users, Coffee, UserX, Search, Filter, Clock,
} from "lucide-react";
import { api, auth } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AvatarBubble } from "@/components/AvatarBubble";
import { StatusBadge } from "@/components/StatusBadge";
import { StatCard } from "@/components/StatCard";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Tab = "today" | "leaves" | "weekly" | "export" | "settings";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin — BDE Attendance" }] }),
  beforeLoad: () => {
    if (typeof window !== "undefined") {
      const u = localStorage.getItem("bde_admin_user");
      if (!u) throw redirect({ to: "/login" });
      const user = JSON.parse(u);
      if (user.role !== "admin") throw redirect({ to: "/dashboard" });
    }
  },
  component: AdminPage,
});

const NAV: { id: Tab; label: string; icon: any }[] = [
  { id: "today", label: "Today's Overview", icon: LayoutDashboard },
  { id: "leaves", label: "Leave Approvals", icon: ClipboardCheck },
  { id: "weekly", label: "Weekly Analytics", icon: BarChart3 },
  { id: "export", label: "Export Data", icon: Download },
  { id: "settings", label: "Settings", icon: SettingsIcon },
];

function AdminPage() {
  const [tab, setTab] = useState<Tab>("today");
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const user = auth.get("admin");

  const doLogout = () => { auth.clear("admin"); navigate({ to: "/login" }); };

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground md:flex">
        <div className="flex items-center gap-2 px-6 py-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-extrabold leading-tight">BDE Attendance</p>
            <p className="text-[11px] opacity-70">Admin Console</p>
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => setTab(n.id)}
              className={cn(
                "flex w-full items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium transition",
                tab === n.id ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-soft" : "text-sidebar-foreground/80 hover:bg-white/5",
              )}
            >
              <n.icon className="h-4 w-4" /> {n.label}
            </button>
          ))}
        </nav>
        <div className="border-t border-sidebar-border p-4">
          <div className="flex items-center gap-3">
            <AvatarBubble name={user?.name || "Admin"} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user?.name}</p>
              <p className="truncate text-xs opacity-70">{user?.email}</p>
            </div>
            <Button size="icon" variant="ghost" onClick={doLogout} className="text-sidebar-foreground hover:bg-white/10">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-border bg-background/95 px-2 py-2 backdrop-blur md:hidden">
        {NAV.map((n) => (
          <button
            key={n.id}
            onClick={() => setTab(n.id)}
            className={cn(
              "flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-[10px] font-medium",
              tab === n.id ? "bg-accent text-primary" : "text-muted-foreground",
            )}
          >
            <n.icon className="h-4 w-4" />
            {n.label.split(" ")[0]}
          </button>
        ))}
      </nav>

      <main className="flex-1 overflow-x-hidden pb-24 md:pb-0">
        <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-8">
          {tab === "today" && <TodayOverview />}
          {tab === "leaves" && <LeaveApprovals />}
          {tab === "weekly" && <WeeklyAnalytics />}
          {tab === "export" && <ExportData />}
          {tab === "settings" && <SettingsPanel />}
        </div>
      </main>
    </div>
  );
}

function PageHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

function TodayOverview() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<string>("all");

  const q = useQuery({
    queryKey: ["adminToday"],
    queryFn: api.adminToday,
    refetchInterval: 10_000,
    retry: false,
  });
  const rows: any[] = q.data || [];
  
  const counts = useMemo(() => {
    const c = { active: 0, break: 0, out: 0, absent: 0, leave: 0 };
    rows.forEach((r) => {
      if (r.status === "active") c.active++;
      else if (r.status === "break") c.break++;
      else if (r.status === "out") c.out++;
      else if (r.status === "leave") c.leave++;
      else c.absent++;
    });
    return c;
  }, [rows]);

  const filtered = useMemo(() => {
    return rows.filter(r => {
      const matchesSearch = r.name.toLowerCase().includes(search.toLowerCase()) || 
                            r.employee_id?.toLowerCase().includes(search.toLowerCase());
      const matchesFilter = filter === "all" || r.status === filter;
      return matchesSearch && matchesFilter;
    });
  }, [rows, search, filter]);

  return (
    <>
      <PageHeader
        title={`Live Attendance — ${new Date().toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}`}
        subtitle="Real-time monitoring of all employees"
        right={
          <span className="inline-flex items-center gap-2 rounded-full border border-success/30 bg-success/10 px-3 py-1.5 text-xs font-semibold text-success">
            <RefreshCw className="h-3 w-3 animate-spin" /> Auto-refresh on
          </span>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard icon={Users} label="Active" value={counts.active} className="border-success/20 bg-success/5" />
        <StatCard icon={Coffee} label="On Break" value={counts.break} className="border-warning/20 bg-warning/5" />
        <StatCard icon={LogOut} label="Logged Out" value={counts.out} className="border-muted bg-muted/5" />
        <StatCard icon={UserX} label="Absent" value={counts.absent} className="border-destructive/20 bg-destructive/5" />
        <StatCard icon={Calendar} label="On Leave" value={counts.leave} className="border-primary/20 bg-primary/5" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 py-2">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input 
            placeholder="Search by name or ID..." 
            className="pl-9 rounded-full bg-muted/50 border-border/50 focus:bg-background transition-all"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0">
          {["all", "active", "break", "out", "leave", "absent"].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-bold transition-all border",
                filter === f 
                  ? "bg-primary text-primary-foreground border-primary shadow-glow scale-105" 
                  : "bg-muted/30 text-muted-foreground border-border/50 hover:bg-muted/50"
              )}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="glass-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-5 py-3">Employee</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Login Time</th>
                <th className="px-5 py-3">Active Duration</th>
                <th className="px-5 py-3 text-center">Breaks</th>
                <th className="px-5 py-3">Department</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-muted-foreground">
                    {q.isLoading ? "Loading live data…" : "No employees found matching your criteria"}
                  </td>
                </tr>
              )}
              {filtered.map((r) => (
                <tr key={r.id} className="border-b border-border/50 transition hover:bg-accent/40">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        <AvatarBubble name={r.name} className="h-10 w-10 border-2 border-background shadow-sm" />
                        {r.status === "active" && (
                          <div className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-background bg-success animate-pulse" />
                        )}
                      </div>
                      <div>
                        <p className="font-extrabold text-foreground">{r.name}</p>
                        <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest">{r.employee_id || "BDE-00X"}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="px-5 py-4 font-bold text-foreground">
                    {r.loginTime || "—"}
                  </td>
                  <td className={cn(
                    "px-5 py-4 font-mono font-bold",
                    r.status === "active" ? "text-success" : "text-foreground"
                  )}>
                    {r.activeDuration || "—"}
                  </td>
                  <td className="px-5 py-4 text-center font-bold">
                    {r.breaks ?? 0}
                  </td>
                  <td className="px-5 py-4 text-muted-foreground font-medium">
                    {r.department || "Business Development"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function LeaveApprovals() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["adminLeaves"], queryFn: api.adminLeaves, retry: false });
  const approve = useMutation({
    mutationFn: ({ id, comment }: { id: string; comment?: string }) => api.approveLeave(id, comment),
    onSuccess: () => { toast.success("Leave approved"); qc.invalidateQueries({ queryKey: ["adminLeaves"] }); },
  });
  const reject = useMutation({
    mutationFn: ({ id, comment }: { id: string; comment?: string }) => api.rejectLeave(id, comment),
    onSuccess: () => { toast.success("Leave rejected"); qc.invalidateQueries({ queryKey: ["adminLeaves"] }); },
  });
  const list: any[] = q.data || [];
  const pending = list.filter((l) => l.status === "pending");
  const reviewed = list.filter((l) => l.status !== "pending");

  return (
    <>
      <PageHeader title="Leave Approvals" subtitle="Review and act on pending requests" />

      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">Pending ({pending.length})</h2>
        {pending.length === 0 && <p className="glass-card rounded-2xl p-8 text-center text-muted-foreground">All caught up 🎉</p>}
        {pending.map((l) => (
          <div key={l.id} className="glass-card flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <AvatarBubble name={l.employeeName || "?"} />
              <div>
                <p className="font-semibold text-foreground">{l.employeeName}</p>
                <p className="text-xs text-muted-foreground">{l.date} • {l.type}</p>
                <p className="mt-1 text-sm text-foreground/80">{l.reason}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button onClick={() => approve.mutate({ id: l.id })} className="rounded-full bg-success text-success-foreground hover:bg-success/90">
                <Check className="mr-1 h-4 w-4" /> Approve
              </Button>
              <Button onClick={() => reject.mutate({ id: l.id })} variant="outline" className="rounded-full border-destructive text-destructive hover:bg-destructive/10">
                <X className="mr-1 h-4 w-4" /> Reject
              </Button>
            </div>
          </div>
        ))}
      </section>

      {reviewed.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">Reviewed</h2>
          {reviewed.map((l) => (
            <div key={l.id} className="glass-card flex items-center justify-between rounded-2xl p-4 opacity-70">
              <div className="flex items-center gap-3">
                <AvatarBubble name={l.employeeName || "?"} />
                <div>
                  <p className="text-sm font-semibold">{l.employeeName}</p>
                  <p className="text-xs text-muted-foreground">{l.date} • {l.type}{l.adminComment ? ` • "${l.adminComment}"` : ""}</p>
                </div>
              </div>
              <StatusBadge status={l.status} />
            </div>
          ))}
        </section>
      )}
    </>
  );
}

function WeeklyAnalytics() {
  const [week, setWeek] = useState<"current" | "previous">("current");
  const q = useQuery({ queryKey: ["adminWeekly", week], queryFn: () => api.adminWeekly(week), retry: false });
  const rows: any[] = q.data || [];

  const hourBand = (h: number) => h >= 8 ? "bg-success" : h >= 4 ? "bg-warning" : "bg-destructive";

  return (
    <>
      <PageHeader
        title="Weekly Analytics"
        subtitle="Sundays are week off for all employees"
        right={
          <Select value={week} onValueChange={(v) => setWeek(v as any)}>
            <SelectTrigger className="w-44 rounded-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="current">Current Week</SelectItem>
              <SelectItem value="previous">Previous Week</SelectItem>
            </SelectContent>
          </Select>
        }
      />

      <div className="glass-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-5 py-3">Employee</th>
                {["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map((d) => <th key={d} className="px-2 py-3 text-center">{d}</th>)}
                <th className="px-3 py-3 text-center">Present</th>
                <th className="px-3 py-3 text-center">Total Hrs</th>
                <th className="px-3 py-3 text-center">Avg/Day</th>
                <th className="px-3 py-3 text-center">Leaves</th>
                <th className="px-5 py-3">Hours/day</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={13} className="px-5 py-12 text-center text-muted-foreground">{q.isLoading ? "Loading…" : "No data for this week"}</td></tr>
              )}
              {rows.map((r) => {
                const days: string[] = r.days || ["WO","WO","WO","WO","WO","WO","WO"];
                const hours: number[] = r.hours || [0,0,0,0,0,0,0];
                const max = Math.max(8, ...hours);
                return (
                  <tr key={r.id || r.name} className="border-b border-border/50">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <AvatarBubble name={r.name} />
                        <span className="font-semibold">{r.name}</span>
                      </div>
                    </td>
                    {days.map((d, i) => (
                      <td key={i} className="px-2 py-3 text-center">
                        <StatusBadge status={d} />
                      </td>
                    ))}
                    <td className="px-3 py-3 text-center font-semibold">{r.totalPresent ?? "—"}</td>
                    <td className="px-3 py-3 text-center font-mono">{r.totalHrs ?? "—"}</td>
                    <td className="px-3 py-3 text-center font-mono">{r.avgHrs ?? "—"}</td>
                    <td className="px-3 py-3 text-center">{r.leaves ?? 0}</td>
                    <td className="px-5 py-3">
                      <div className="flex h-8 items-end gap-1">
                        {hours.map((h, i) => (
                          <div key={i} className={cn("w-2 rounded-t", hourBand(h))} style={{ height: `${(h / max) * 100}%` }} title={`${h}h`} />
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function ExportData() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [recent, setRecent] = useState<{ name: string; date: string; params: string }[]>([]);
  const [loading, setLoading] = useState<string | null>(null);

  const download = async (label: string, params: string) => {
    setLoading(label);
    try {
      const blob = await api.exportData(params);
      const url = URL.createObjectURL(blob as any);
      const a = document.createElement("a");
      const fname = `bde-attendance-${label.toLowerCase().replace(/\s+/g, "-")}-${Date.now()}.xlsx`;
      a.href = url; a.download = fname; a.click();
      URL.revokeObjectURL(url);
      setRecent((r) => [{ name: fname, date: new Date().toLocaleString(), params }, ...r].slice(0, 6));
      toast.success("Export ready");
    } catch (e: any) {
      toast.error(e.message || "Export failed");
    } finally {
      setLoading(null);
    }
  };

  return (
    <>
      <PageHeader title="Export Data" subtitle="Exports in Excel format matching BDE Monthly Attendance sheet layout" />

      <div className="grid gap-4 md:grid-cols-3">
        <ExportCard title="Previous Week" desc="Mon–Sat of the last completed week" onClick={() => download("Previous Week", "type=week")} loading={loading === "Previous Week"} />
        <ExportCard title="Previous Month" desc="Full calendar month" onClick={() => download("Previous Month", "type=month")} loading={loading === "Previous Month"} />
        
        <div className="glass-card flex flex-col justify-between rounded-2xl p-5 border-primary/20 bg-primary/5">
          <div>
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-glow">
              <RefreshCw className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-foreground">Sync Google Sheets</h3>
            <p className="mt-1 text-xs text-muted-foreground">Manually push today's attendance to the linked spreadsheet.</p>
          </div>
          <Button 
            className="mt-4 w-full rounded-full gradient-hero font-semibold"
            onClick={async () => {
              setLoading("Sync");
              try {
                await api.syncGoogleSheets();
                toast.success("Google Sheets synced successfully!");
              } catch (e: any) {
                toast.error(e.message || "Sync failed");
              } finally {
                setLoading(null);
              }
            }}
            disabled={loading === "Sync"}
          >
            {loading === "Sync" ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            Sync Now
          </Button>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <div className="mb-3 flex items-center gap-2 text-primary">
            <Calendar className="h-5 w-5" />
            <h3 className="font-bold">Custom Range</h3>
          </div>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">From</Label>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">To</Label>
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
            <Button
              disabled={!from || !to || loading === "Custom"}
              onClick={() => download("Custom", `from=${from}&to=${to}`)}
              className="w-full rounded-full gradient-hero font-semibold"
            >
              <Download className="mr-2 h-4 w-4" /> Export
            </Button>
          </div>
        </div>
      </div>

      <div className="glass-card rounded-2xl">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-base font-bold">Recent Exports</h2>
        </div>
        {recent.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted-foreground">Your exports will appear here</p>
        ) : (
          <ul className="divide-y divide-border">
            {recent.map((r) => (
              <li key={r.name} className="flex items-center justify-between px-5 py-3 text-sm">
                <div className="flex items-center gap-3">
                  <FileSpreadsheet className="h-4 w-4 text-primary" />
                  <div>
                    <p className="font-semibold">{r.name}</p>
                    <p className="text-xs text-muted-foreground">{r.date}</p>
                  </div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => download("Re-download", r.params)} className="text-primary">
                  Download again
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function ExportCard({ title, desc, onClick, loading }: { title: string; desc: string; onClick: () => void; loading: boolean }) {
  return (
    <button onClick={onClick} disabled={loading} className="glass-card group rounded-2xl p-5 text-left transition hover:shadow-glow disabled:opacity-60">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary group-hover:gradient-hero group-hover:text-primary-foreground">
        <Download className="h-5 w-5" />
      </div>
      <h3 className="font-bold text-foreground">{title}</h3>
      <p className="mt-1 text-xs text-muted-foreground">{desc}</p>
      <p className="mt-3 text-xs font-semibold text-primary">{loading ? "Generating…" : "Download .xlsx →"}</p>
    </button>
  );
}

function SettingsPanel() {
  return (
    <>
      <PageHeader title="Settings" subtitle="Configure your workspace" />
      <div className="glass-card rounded-2xl p-8 text-center text-muted-foreground">
        Settings coming soon ✨
      </div>
    </>
  );
}
