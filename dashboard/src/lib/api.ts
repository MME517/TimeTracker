import { supabase } from './supabase';

const BASE = import.meta.env.VITE_API_URL as string;

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function send(path: string, method: string, body?: unknown): Promise<Response> {
  const { data } = await supabase.auth.getSession(); // supabase-js refreshes the token if needed
  const headers: Record<string, string> = {};
  if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
  // Content-Type only when there IS a body: Fastify rejects an empty body declared as JSON
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection.');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new ApiError(res.status, err?.message ?? res.statusText);
  }
  return res;
}

export const api = {
  get: async <T>(path: string) => (await send(path, 'GET')).json() as Promise<T>,
  post: async <T>(path: string, body?: unknown) => (await send(path, 'POST', body)).json() as Promise<T>,
  patch: async <T>(path: string, body?: unknown) => (await send(path, 'PATCH', body)).json() as Promise<T>,
  /** CSV needs the Authorization header, so a plain <a href> would not work: fetch a blob, then save it. */
  download: async (path: string, filename: string) => {
    const blob = await (await send(path, 'GET')).blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  },
};

export const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');