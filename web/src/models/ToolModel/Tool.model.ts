import type { ToolSummary } from '@/services/generator/interfaces/generator.interface';

export class ToolModel {
  constructor(public readonly raw: ToolSummary) {}
  get authLabel() { return this.raw.security.length ? this.raw.security.map((a) => a.join('+')).join(' | ') : 'public'; }
  get readOnly() { return this.raw.method === 'GET'; }
}
