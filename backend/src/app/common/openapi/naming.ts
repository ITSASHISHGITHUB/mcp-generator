export const snake = (s: string) =>
  s.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').toLowerCase();

/** Stable, unique, MCP-friendly tool names: operationId in snake_case, or "<method>_<path words>". */
export function toolNames(ops: { operationId?: string; method: string; path: string }[]): string[] {
  const used = new Map<string, number>();
  return ops.map((op) => {
    const words = op.path.split('/').filter(Boolean).map((seg) => (seg.startsWith('{') ? 'by_' + snake(seg.slice(1, -1)) : snake(seg)));
    let n = snake(op.operationId || '') || `${op.method.toLowerCase()}_${words.join('_') || 'root'}`;
    n = n.slice(0, 56);
    const c = used.get(n) ?? 0;
    used.set(n, c + 1);
    return c ? `${n}_${c + 1}` : n;
  });
}

export const envName = (scheme: string) => snake(scheme).toUpperCase();
