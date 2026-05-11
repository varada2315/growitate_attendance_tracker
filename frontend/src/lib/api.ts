// API client for BDE Attendance backend
const BASE = (import.meta.env.VITE_API_URL as string) || "";

function token(path: string) {
  if (typeof window === "undefined") return null;
  // Use admin token for admin endpoints, employee token for others
  const role = path.startsWith("/api/admin") ? "admin" : "employee";
  const prefix = role === "admin" ? "bde_admin_" : "bde_employee_";
  return localStorage.getItem(prefix + "token");
}

async function request<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(opts.headers as Record<string, string>),
  };
  const t = token(path);
  if (t) headers.Authorization = `Bearer ${t}`;
  const res = await fetch(`${BASE}${path}`, { ...opts, headers });
  if (!res.ok) {
    let msg = res.statusText;
    try { const j = await res.json(); msg = j.message || msg; } catch {}
    throw new Error(msg || "Request failed");
  }
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) return res.json();
  return (await res.blob()) as unknown as T;
}

export const api = {
  signup: (data: any) => request<{ token: string; user: any }>("/api/auth/signup", { method: "POST", body: JSON.stringify(data) }),
  login: (data: any) => request<{ token: string; user: any }>("/api/auth/login", { method: "POST", body: JSON.stringify(data) }),

  attendanceLogin: () => request("/api/attendance/login", { method: "POST" }),
  todayAttendance: () => request<any>("/api/attendance/today"),
  breakStart: () => request("/api/attendance/break/start", { method: "POST" }),
  breakEnd: () => request("/api/attendance/break/end", { method: "POST" }),
  attendanceLogout: () => request("/api/attendance/logout", { method: "POST" }),
  myAttendance: () => request<any[]>("/api/attendance/me"),
  myLeaves: () => request<any[]>("/api/leaves/me"),
  requestLeave: (data: any) => request("/api/leaves", { method: "POST", body: JSON.stringify(data) }),

  adminToday: () => request<any[]>("/api/admin/today"),
  adminWeekly: (week?: string) => request<any[]>(`/api/admin/analytics/weekly${week ? `?week=${week}` : ""}`),
  adminLeaves: () => request<any[]>("/api/admin/leaves"),
  approveLeave: (id: string, comment?: string) => request(`/api/admin/leaves/${id}/approve`, { method: "POST", body: JSON.stringify({ comment }) }),
  rejectLeave: (id: string, comment?: string) => request(`/api/admin/leaves/${id}/reject`, { method: "POST", body: JSON.stringify({ comment }) }),
  exportData: (params: string) => request<Blob>(`/api/admin/export?${params}`),
  syncGoogleSheets: () => request<{ message: string }>("/api/admin/sync-sheets", { method: "POST" }),
};

export type User = {
  id: string;
  name: string;
  email: string;
  employeeId?: string;
  department?: string;
  role: "employee" | "admin";
};

export const auth = {
  set(token: string, user: User) {
    const prefix = user.role === "admin" ? "bde_admin_" : "bde_employee_";
    localStorage.setItem(prefix + "token", token);
    localStorage.setItem(prefix + "user", JSON.stringify(user));
  },
  get(role: "employee" | "admin"): User | null {
    if (typeof window === "undefined") return null;
    const prefix = role === "admin" ? "bde_admin_" : "bde_employee_";
    const u = localStorage.getItem(prefix + "user");
    return u ? JSON.parse(u) : null;
  },
  clear(role: "employee" | "admin") {
    const prefix = role === "admin" ? "bde_admin_" : "bde_employee_";
    localStorage.removeItem(prefix + "token");
    localStorage.removeItem(prefix + "user");
  },
};
