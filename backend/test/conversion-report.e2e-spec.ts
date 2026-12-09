import { mkdirSync, mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SAMPLES, sample } from '../src/app/common/__tests__/helpers';
import { buildProject } from '../src/app/common/codegen/builder';
import { loadSpec } from '../src/app/common/openapi/parse';
import { GeneratorService } from '../src/app/modules/generator/generator.service';
import { PlaygroundService } from '../src/app/modules/playground/playground.service';
import { SpecsService } from '../src/app/modules/specs/specs.service';

process.env.SQLITE_PATH = join(mkdtempSync(join(tmpdir(), 'mcpgen-rep-')), 'g.db');

/** Converts every sample spec (both groupings), then actually calls EVERY generated tool through an MCP client against the generated mock. */
describe('conversion report', () => {
  let app: INestApplication;
  beforeAll(async () => {
    const { AppModule } = await import('../src/app/app.module');
    app = (await Test.createTestingModule({ imports: [AppModule] }).compile()).createNestApplication();
    await app.init();
  });
  afterAll(async () => { await app.close(); });

  it('reports operations converted and tool-call success rate', async () => {
    const specs = app.get(SpecsService), gen = app.get(GeneratorService), pg = app.get(PlaygroundService);
    const rows: any[] = [];
    for (const [id, file] of [['pet-adoption', SAMPLES[0]], ['task-tracker', SAMPLES[1]], ['billing', SAMPLES[2]]]) {
      for (const grouping of ['operation', 'tag'] as const) {
        const a = await specs.analyze({ sampleId: id });
        const t0 = performance.now();
        const model = await loadSpec(sample(file));
        const proj = buildProject(model, { grouping });
        const genMs = performance.now() - t0;
        const g = await gen.generate({ specId: a.id, grouping });
        const s = await pg.start(g.id);
        let attempted = 0, ok = 0; const failures: string[] = [];
        for (const op of proj.manifest.operations) {
          attempted++;
          const group = proj.manifest.groups.find((x: any) => x.operations.includes(op.toolName));
          const r = grouping === 'operation' ? await pg.call(s.sessionId, op.toolName, op.example) : await pg.call(s.sessionId, group.name, { operation: op.toolName, arguments: op.example });
          if (!r.isError) ok++; else failures.push(op.toolName);
        }
        await pg.stop(s.sessionId);
        const loc = Object.values(proj.files).reduce((n, c) => n + c.split('\n').length, 0);
        rows.push({ spec: id, format: proj.summary.format, grouping, operationsTotal: proj.summary.operationsTotal, operationsConverted: proj.summary.operationsConverted, tools: proj.summary.tools, callsAttempted: attempted, callsSucceeded: ok, failures, generationMs: Math.round(genMs), generatedFiles: Object.keys(proj.files).length, generatedLoc: loc });
      }
    }
    const per = rows.filter((r) => r.grouping === 'operation');
    const total = { specs: 3, operationsTotal: per.reduce((n, r) => n + r.operationsTotal, 0), operationsConverted: per.reduce((n, r) => n + r.operationsConverted, 0), callsAttempted: rows.reduce((n, r) => n + r.callsAttempted, 0), callsSucceeded: rows.reduce((n, r) => n + r.callsSucceeded, 0) };
    const report = { generatedAt: new Date().toISOString(), node: process.version, conversionRate: total.operationsConverted / total.operationsTotal, toolCallSuccessRate: total.callsSucceeded / total.callsAttempted, total, rows };
    const out = join(__dirname, '../bench/conversion-report.json');
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify(report, null, 2));
    expect(total.operationsConverted).toBe(35);
    expect(report.conversionRate).toBe(1);
    expect(report.toolCallSuccessRate).toBe(1);
  }, 240_000);
});
