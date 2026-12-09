import { loggedOut, } from '@/lib/store/slices/auth.slice';
import { wakeEnd, wakeStart } from '@/lib/store/slices/app.slice';
import { store } from '@/lib/store/store';
import { API_URL } from '@/utils/env';
import type { RequestOptions } from './interfaces/http.interface';

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const COLD = new Set([0, 502, 503, 504]);

/**
 * fetch wrapper: adds the JWT, and on network errors / 502-504 (free-tier host still booting) retries with
 * exponential backoff while the UI shows a "server waking up, retrying..." banner.
 */
export async function http<T>(path: string, o: RequestOptions = {}): Promise<T> {
  const max = o.retryCold === false ? 1 : 9;
  for (let attempt = 1; ; attempt++) {
    let status = 0;
    try {
      const token = store.getState().auth.token;
      const res = await fetch(API_URL + path, {
        method: o.method || (o.body ? 'POST' : 'GET'),
        headers: { 'content-type': 'application/json', ...(token && o.auth !== false ? { authorization: `Bearer ${token}` } : {}) },
        body: o.body ? JSON.stringify(o.body) : undefined,
      });
      status = res.status;
      if (!COLD.has(status)) {
        if (store.getState().app.waking) store.dispatch(wakeEnd());
        const text = await res.text();
        const data = text ? JSON.parse(text) : null;
        if (status === 401 && path !== '/auth/login') store.dispatch(loggedOut());
        if (!res.ok) throw new ApiError(status, Array.isArray(data?.message) ? data.message.join(', ') : data?.message || res.statusText);
        return data as T;
      }
    } catch (e) {
      if (e instanceof ApiError) throw e;
      status = 0;
    }
    if (attempt >= max) {
      store.dispatch(wakeEnd());
      throw new ApiError(status, 'Server unreachable. It may still be starting - try again in a minute.');
    }
    const delay = Math.min(1000 * 2 ** (attempt - 1), 8000);
    store.dispatch(wakeStart({ attempt, nextRetryMs: delay }));
    await sleep(delay);
  }
}
