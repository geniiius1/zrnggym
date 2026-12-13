export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

interface CacheEntry {
  data: unknown;
  ts: number;
}

const getCache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<unknown>>();
const DEFAULT_PREFETCH_TTL_MS = 15_000;

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    credentials: 'include',
    ...options,
    headers,
  });

  const text = await res.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    const errMsg =
      typeof data === 'object' && data !== null && 'error' in data
        ? String((data as { error: unknown }).error)
        : `Request failed (${res.status})`;
    throw new ApiError(errMsg, res.status);
  }

  return data as T;
}

function getWithDedup<T>(url: string): Promise<T> {
  const existing = inFlight.get(url);
  if (existing) {
    return existing as Promise<T>;
  }

  const pending = request<T>(url)
    .then((res) => {
      getCache.set(url, { data: res, ts: Date.now() });
      return res;
    })
    .finally(() => {
      inFlight.delete(url);
    });

  inFlight.set(url, pending);
  return pending;
}

export const api = {
  /** Synchronous peek into the in-memory GET cache for instant route rendering. */
  getPeek: <T>(url: string, maxAgeMs = 120_000): T | null => {
    const entry = getCache.get(url);
    if (!entry) return null;
    if (Date.now() - entry.ts > maxAgeMs) return null;
    return entry.data as T;
  },

  /** Warms cache in the background on link hover/focus. */
  prefetch: (url: string): void => {
    const entry = getCache.get(url);
    if (entry && Date.now() - entry.ts < DEFAULT_PREFETCH_TTL_MS) return;
    if (inFlight.has(url)) return;
    void getWithDedup(url).catch(() => {
      // ignore speculative prefetch errors
    });
  },

  invalidateCache: (prefix?: string): void => {
    if (!prefix) {
      getCache.clear();
      return;
    }
    for (const key of getCache.keys()) {
      if (key.startsWith(prefix)) {
        getCache.delete(key);
      }
    }
  },

  get: <T>(url: string) => getWithDedup<T>(url),

  post: async <T>(url: string, body?: unknown) => {
    const res = await request<T>(url, {
      method: 'POST',
      body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
    getCache.clear();
    return res;
  },

  put: async <T>(url: string, body?: unknown) => {
    const res = await request<T>(url, {
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    getCache.clear();
    return res;
  },

  delete: async <T>(url: string) => {
    const res = await request<T>(url, { method: 'DELETE' });
    getCache.clear();
    return res;
  },
};
