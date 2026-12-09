export const ms = (n?: number) => (n == null ? '-' : n < 1000 ? `${n.toFixed(n < 10 ? 1 : 0)} ms` : `${(n / 1000).toFixed(2)} s`);
export const num = (n?: number) => (n == null ? '-' : n.toLocaleString('en-US'));
export const ago = (t?: number) => {
  if (!t) return '-';
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)}m ago` : `${Math.round(s / 3600)}h ago`;
};
export const clock = (t?: number) => (t ? new Date(t).toLocaleTimeString('en-GB') : '-');
