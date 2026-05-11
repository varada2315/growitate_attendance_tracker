import { createFileRoute, useNavigate, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Calendar, Clock, Coffee, LogOut, PlayCircle, PauseCircle, Sparkles, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, auth } from "@/lib/api";
import { AvatarBubble } from "@/components/AvatarBubble";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { LiveClock } from "@/components/LiveClock";
import { toast } from "sonner";

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — BDE Attendance" }] }),
  beforeLoad: () => {
    if (typeof window !== "undefined") {
      const u = localStorage.getItem("bde_employee_user");
      if (!u) throw redirect({ to: "/login" });
    }
  },
  component: DashboardPage,
});

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good Morning";
  if (h < 17) return "Good Afternoon";
  return "Good Evening";
}

type Today = {
  loginTime?: string | null;
  logoutTime?: string | null;
  status: "active" | "break" | "out";
  breaks: { start: string; end?: string | null; durationMin?: number }[];
};

function DashboardPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const user = auth.get("employee");

  // local optimistic state (since backend shape unknown)
  const [today, setToday] = useState<Today>({ status: "out", breaks: [] });

  useEffect(() => {
    // We no longer auto-record login. The user must click the Login button.
    if (!user) return;
  }, [user]);

  const attendanceQ = useQuery({ queryKey: ["myAttendance"], queryFn: api.myAttendance, retry: false });
  const leavesQ = useQuery({ queryKey: ["myLeaves"], queryFn: api.myLeaves, retry: false });
  const todayQ = useQuery({ 
    queryKey: ["todayAttendance"], 
    queryFn: api.todayAttendance, 
    retry: false,
    refetchInterval: 10_000,
  });

  useEffect(() => {
    if (todayQ.data?.log) {
      const { log, breaks } = todayQ.data;
      setToday({
        loginTime: log.login_time,
        logoutTime: log.logout_time,
        status: log.status,
        breaks: (breaks || []).map((b: any) => ({
          start: b.break_start,
          end: b.break_end,
          durationMin: b.duration_mins
        }))
      });
    }
  }, [todayQ.data]);

  const loginMutation = useMutation({
    mutationFn: api.attendanceLogin,
    onSuccess: () => {
      toast.success("Logged in for the day");
      qc.invalidateQueries({ queryKey: ["todayAttendance"] });
      qc.invalidateQueries({ queryKey: ["myAttendance"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const startBreak = useMutation({
    mutationFn: api.breakStart,
    onSuccess: () => {
      toast.success("Break started");
      qc.invalidateQueries({ queryKey: ["todayAttendance"] });
    },
    onError: (e: any) => toast.error(e.message),
  });
  const endBreak = useMutation({
    mutationFn: api.breakEnd,
    onSuccess: () => {
      toast.success("Welcome back!");
      qc.invalidateQueries({ queryKey: ["todayAttendance"] });
    },
    onError: (e: any) => toast.error(e.message),
  });
  const logout = useMutation({
    mutationFn: api.attendanceLogout,
    onSuccess: () => {
      auth.clear("employee");
      toast.success("Logged out for the day");
      qc.invalidateQueries({ queryKey: ["todayAttendance"] });
      navigate({ to: "/login" });
    },
    onError: (e: any) => toast.error(e.message),
  });

  // active hours ticker
  const [, tick] = useState(0);
  useEffect(() => { const i = setInterval(() => tick((t) => t + 1), 1000); return () => clearInterval(i); }, []);
  const activeMs = (() => {
    if (!today.loginTime) return 0;
    const total = Date.now() - new Date(today.loginTime).getTime();
    const breakMs = today.breaks.reduce((s, b) => {
      const end = b.end ? new Date(b.end).getTime() : (today.status === "break" ? Date.now() : new Date(b.start).getTime());
      return s + Math.max(0, end - new Date(b.start).getTime());
    }, 0);
    return Math.max(0, total - breakMs);
  })();
  const fmt = (ms: number) => {
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const fmtTime = (iso?: string | null) => iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—";

  return (
    <div className="min-h-screen">
      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl gradient-hero shadow-soft">
              <Sparkles className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-primary">BDE Attendance</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-foreground">{user?.name}</p>
              <p className="text-xs text-muted-foreground">{user?.department}</p>
            </div>
            <AvatarBubble name={user?.name || "?"} />
            <Button variant="ghost" size="icon" onClick={() => logout.mutate()} title="Logout">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Hero status card */}
        <section className="relative overflow-hidden rounded-3xl gradient-hero p-6 text-primary-foreground shadow-glow sm:p-8">
          <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
          <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm font-medium opacity-90">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
              <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">{greeting()}, {user?.name?.split(" ")[0] || "there"} 👋</h1>
              <p className="mt-1 text-sm opacity-90">Logged in at {fmtTime(today.loginTime)} • current time <LiveClock className="font-mono" /></p>
            </div>
            <div className="flex flex-col items-start gap-3 md:items-end">
              <StatusBadge status={today.status} className="bg-white/20 text-white border-white/30 backdrop-blur" />
              <div className="rounded-2xl bg-white/15 px-4 py-3 backdrop-blur">
                <p className="text-xs uppercase tracking-wide opacity-80">Active hours today</p>
                <p className="font-mono text-2xl font-bold">{fmt(activeMs)}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Stats */}
        <section className="grid gap-4 sm:grid-cols-3">
          <StatCard icon={Clock} label="Login Time" value={fmtTime(today.loginTime)} />
          <StatCard icon={PlayCircle} label="Active Hours" value={<span className="font-mono">{fmt(activeMs)}</span>} sub="live" />
          <StatCard icon={Coffee} label="Breaks Taken" value={today.breaks.length} sub={today.breaks.filter(b=>b.end).length + " completed"} />
        </section>

        {/* Actions */}
        <section className="glass-card rounded-2xl p-5">
          <div className="flex flex-wrap gap-3">
            {today.status === "out" && !today.loginTime && (
              <Button onClick={() => loginMutation.mutate()} className="rounded-full gradient-hero shadow-soft hover:shadow-glow px-8">
                <Clock className="mr-2 h-4 w-4" /> Start Day (Login)
              </Button>
            )}
            <Button onClick={() => startBreak.mutate()} disabled={today.status !== "active"} variant="outline" className="rounded-full border-warning text-warning-foreground hover:bg-warning/10">
              <PauseCircle className="mr-2 h-4 w-4" /> Start Break
            </Button>
            <Button onClick={() => endBreak.mutate()} disabled={today.status !== "break"} variant="outline" className="rounded-full border-success text-success hover:bg-success/10">
              <PlayCircle className="mr-2 h-4 w-4" /> End Break
            </Button>
            <Button onClick={() => logout.mutate()} disabled={today.status === "out"} className="ml-auto rounded-full bg-destructive/10 text-destructive hover:bg-destructive/20">
              <LogOut className="mr-2 h-4 w-4" /> Logout for the Day
            </Button>
          </div>
        </section>

        {/* Today break history */}
        <section className="glass-card rounded-2xl">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="text-base font-bold text-foreground">Today's Breaks</h2>
            <span className="text-xs text-muted-foreground">{today.breaks.length} total</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-5 py-3">Break #</th>
                  <th className="px-5 py-3">Start</th>
                  <th className="px-5 py-3">End</th>
                  <th className="px-5 py-3">Duration</th>
                </tr>
              </thead>
              <tbody>
                {today.breaks.length === 0 && (
                  <tr><td colSpan={4} className="px-5 py-8 text-center text-muted-foreground">No breaks yet today ☕</td></tr>
                )}
                {today.breaks.map((b, i) => (
                  <tr key={i} className="odd:bg-accent/30">
                    <td className="px-5 py-3 font-semibold">#{i + 1}</td>
                    <td className="px-5 py-3">{fmtTime(b.start)}</td>
                    <td className="px-5 py-3">{b.end ? fmtTime(b.end) : <span className="text-warning-foreground">in progress…</span>}</td>
                    <td className="px-5 py-3 font-mono">{b.durationMin != null ? `${b.durationMin}m` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 30 day attendance */}
        <section className="glass-card rounded-2xl">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="text-base font-bold text-foreground">My Attendance — Last 30 Days</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Login</th>
                  <th className="px-5 py-3">Logout</th>
                  <th className="px-5 py-3">Breaks</th>
                  <th className="px-5 py-3">Active Hrs</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {(attendanceQ.data || []).length === 0 && (
                  <tr><td colSpan={6} className="px-5 py-8 text-center text-muted-foreground">{attendanceQ.isLoading ? "Loading…" : "No history yet"}</td></tr>
                )}
                {(attendanceQ.data || []).map((row: any, i: number) => (
                  <tr key={i} className="odd:bg-accent/30">
                    <td className="px-5 py-3 font-medium">{row.date}</td>
                    <td className="px-5 py-3">{row.login || "—"}</td>
                    <td className="px-5 py-3">{row.logout || "—"}</td>
                    <td className="px-5 py-3">{row.breaks ?? 0}</td>
                    <td className="px-5 py-3 font-mono">{row.activeHrs ?? "—"}</td>
                    <td className="px-5 py-3"><StatusBadge status={row.status || "P"} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Leaves */}
        <section className="grid gap-6 lg:grid-cols-2">
          <LeaveRequestForm onSubmitted={() => qc.invalidateQueries({ queryKey: ["myLeaves"] })} />
          <div className="glass-card rounded-2xl">
            <div className="border-b border-border px-5 py-4">
              <h2 className="text-base font-bold text-foreground">My Leave Requests</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Type</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(leavesQ.data || []).length === 0 && (
                    <tr><td colSpan={3} className="px-5 py-8 text-center text-muted-foreground">No requests yet</td></tr>
                  )}
                  {(leavesQ.data || []).map((l: any) => (
                    <tr key={l.id} className="odd:bg-accent/30">
                      <td className="px-5 py-3">{l.date}</td>
                      <td className="px-5 py-3">{l.type}</td>
                      <td className="px-5 py-3"><StatusBadge status={l.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function LeaveRequestForm({ onSubmitted }: { onSubmitted: () => void }) {
  const [form, setForm] = useState({ date: "", type: "", reason: "" });
  const [loading, setLoading] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.requestLeave(form);
      toast.success("Leave request submitted");
      setForm({ date: "", type: "", reason: "" });
      onSubmitted();
    } catch (err: any) {
      toast.error(err.message || "Failed");
    } finally {
      setLoading(false);
    }
  };
  return (
    <form onSubmit={submit} className="glass-card space-y-4 rounded-2xl p-6">
      <div>
        <h2 className="text-base font-bold text-foreground">Request Leave</h2>
        <p className="text-xs text-muted-foreground">We'll route it to your admin</p>
      </div>
      <div className="space-y-1.5">
        <Label>Date</Label>
        <Input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
      </div>
      <div className="space-y-1.5">
        <Label>Leave Type</Label>
        <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
          <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="Casual">Casual Leave</SelectItem>
            <SelectItem value="Sick">Sick Leave</SelectItem>
            <SelectItem value="Earned">Earned Leave</SelectItem>
            <SelectItem value="WFH">Work From Home</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label>Reason</Label>
        <Textarea required rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Brief reason…" />
      </div>
      <Button type="submit" disabled={loading} className="w-full rounded-full gradient-hero font-semibold shadow-soft hover:shadow-glow">
        <Send className="mr-2 h-4 w-4" /> Submit Request
      </Button>
    </form>
  );
}
