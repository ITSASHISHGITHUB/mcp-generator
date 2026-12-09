import type { Generation } from '@/services/generator/interfaces/generator.interface';

export class GenerationModel {
  constructor(public readonly raw: Generation) {}
  get conversionPct() { const s = this.raw.summary; return s.operationsTotal ? Math.round((s.operationsConverted / s.operationsTotal) * 100) : 0; }
  get totalBytes() { return this.raw.files.reduce((n, f) => n + f.bytes, 0); }
  /** files grouped by top-level folder for the tree */
  get tree() {
    const m = new Map<string, string[]>();
    for (const f of this.raw.files) { const d = f.path.includes('/') ? f.path.split('/')[0] : '.'; (m.get(d) ?? m.set(d, []).get(d)!).push(f.path); }
    return [...m.entries()];
  }
}
