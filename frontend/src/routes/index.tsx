import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    if (typeof window !== "undefined") {
      const u = localStorage.getItem("bde_user");
      if (u) {
        const user = JSON.parse(u);
        throw redirect({ to: user.role === "admin" ? "/admin" : "/dashboard" });
      }
    }
    throw redirect({ to: "/login" });
  },
});
