'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Runs `fn` now and every `intervalMs`; exposes {data, error, loading, reload}. */
export function usePolling<T>(fn: () => Promise<T>, intervalMs = 0, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const ref = useRef(fn);
  ref.current = fn;
  const reload = useCallback(async () => {
    try { setData(await ref.current()); setError(null); } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }, []);
  useEffect(() => {
    let alive = true;
    const tick = async () => { if (alive) await reload(); };
    tick();
    const t = intervalMs ? setInterval(tick, intervalMs) : undefined;
    return () => { alive = false; if (t) clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intervalMs, reload, ...deps]);
  return { data, error, loading, reload };
}
