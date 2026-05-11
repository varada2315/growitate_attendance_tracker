import { cn } from "@/lib/utils";

export function AvatarBubble({ name, className }: { name: string; className?: string }) {
  const initials = (name && name !== "?")
    ? name
        .split(" ")
        .map((n) => n[0])
        .filter(Boolean)
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "";

  return (
    <div className={cn("flex h-9 w-9 items-center justify-center rounded-full bg-accent text-sm font-bold text-primary ring-2 ring-primary/20", className)}>
      {initials || "?"}
    </div>
  );
}
