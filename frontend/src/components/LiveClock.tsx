import { useEffect, useState } from "react";

export function LiveClock({ className, since }: { className?: string; since?: string | Date | null }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const i = setInterval(() => tick((t) => t + 1), 1000);
    return () => clearInterval(i);
  }, []);
  if (since) {
    const start = new Date(since).getTime();
    const diff = Math.max(0, Date.now() - start);
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    return <span className={className}>{`${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`}</span>;
  }
  const now = new Date();
  return <span className={className}>{now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>;
}
