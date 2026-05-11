import { cn } from "@/lib/utils";

type Status = "active" | "break" | "out" | "absent" | "leave" | "wo" | "P" | "A" | "L" | "WO" | "pending" | "approved" | "rejected";

const map: Record<string, { label: string; cls: string; dot?: string }> = {
  active: { label: "Active", cls: "bg-success/15 text-success border-success/30", dot: "bg-success" },
  break: { label: "On Break", cls: "bg-warning/15 text-warning-foreground border-warning/40", dot: "bg-warning" },
  out: { label: "Logged Out", cls: "bg-muted text-muted-foreground border-border", dot: "bg-muted-foreground" },
  absent: { label: "Absent", cls: "bg-destructive/10 text-destructive border-destructive/30", dot: "bg-destructive" },
  leave: { label: "On Leave", cls: "bg-primary/10 text-primary border-primary/30", dot: "bg-primary" },
  wo: { label: "Week Off", cls: "bg-muted text-muted-foreground border-border" },
  P: { label: "P", cls: "bg-success/15 text-success border-success/30" },
  A: { label: "A", cls: "bg-destructive/10 text-destructive border-destructive/30" },
  L: { label: "L", cls: "bg-primary/10 text-primary border-primary/30" },
  WO: { label: "WO", cls: "bg-muted text-muted-foreground border-border" },
  pending: { label: "Pending", cls: "bg-warning/15 text-warning-foreground border-warning/40" },
  approved: { label: "Approved", cls: "bg-success/15 text-success border-success/30" },
  rejected: { label: "Rejected", cls: "bg-destructive/10 text-destructive border-destructive/30" },
};

export function StatusBadge({ status, className }: { status: Status | string; className?: string }) {
  const cfg = map[status] || { label: status, cls: "bg-muted text-muted-foreground border-border" };
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold", cfg.cls, className)}>
      {cfg.dot && <span className={cn("h-1.5 w-1.5 rounded-full", cfg.dot)} />}
      {cfg.label}
    </span>
  );
}
