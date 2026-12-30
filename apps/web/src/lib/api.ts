import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function getAccessToken(): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = createClient();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getAccessToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  const resp = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const contentType = resp.headers.get("content-type") || "";
  if (contentType.includes("text/csv")) {
    if (!resp.ok) throw new Error("Export failed");
    return (await resp.text()) as unknown as T;
  }

  const json = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const msg =
      json?.error?.message || json?.detail || `Request failed (${resp.status})`;
    throw new Error(msg);
  }
  return json.data as T;
}
