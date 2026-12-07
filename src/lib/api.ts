import { API_BASE } from "./config";
import { loadTokens, saveTokens, clearStoredTokens, getPersistMode, StoredTokens } from "./storage";

let onAuthLost: (() => void) | null = null;
export function setOnAuthLost(fn: (() => void) | null) { onAuthLost = fn; }

let refreshing: Promise<StoredTokens | null> | null = null;

async function refreshTokens(): Promise<StoredTokens | null> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const current = await loadTokens();
    if (!current?.refreshToken) return null;
    try {
      const res = await fetch(`${API_BASE}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      });
      if (!res.ok) {
        await clearStoredTokens();
        return null;
      }
      const data = await res.json();
      const next: StoredTokens = { accessToken: data.accessToken, refreshToken: data.refreshToken };
      const persist = await getPersistMode();
      await saveTokens(next, persist);
      return next;
    } catch {
      return null;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

export async function apiFetch<T = any>(path: string, options: RequestInit & { auth?: boolean; retry?: boolean } = {}): Promise<T> {
  const { auth = true, retry = true, headers, ...rest } = options;
  const h: Record<string, string> = { "Content-Type": "application/json", ...(headers as any || {}) };
  if (auth) {
    const tokens = await loadTokens();
    if (tokens?.accessToken) h["Authorization"] = `Bearer ${tokens.accessToken}`;
  }
  const res = await fetch(`${API_BASE}${path}`, { ...rest, headers: h });
  if (res.status === 401 && auth && retry) {
    const next = await refreshTokens();
    if (next) {
      return apiFetch<T>(path, { ...options, retry: false });
    }
    if (onAuthLost) onAuthLost();
    throw new Error("unauthorized");
  }
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const err: any = new Error(data?.error || `http_${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data as T;
}
