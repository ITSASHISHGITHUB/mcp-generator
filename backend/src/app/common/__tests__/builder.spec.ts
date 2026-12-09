import { execFileSync } from 'child_process';
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'fs';
import { unzipSync, strFromU8 } from 'fflate';
import { tmpdir } from 'os';
import { dirname, join } from 'path';
import { buildProject, GeneratedProject, zipProject } from '../codegen/builder';
import { loadSpec } from '../openapi/parse';
import { SAMPLES, sample } from './helpers';

const gen = (f: string, grouping: 'operation' | 'tag' = 'operation') => loadSpec(sample(f)).then((m) => buildProject(m, { grouping }));
const NM = join(process.cwd(), 'node_modules');
export function materialize(p: GeneratedProject) {
  const dir = mkdtempSync(join(tmpdir(), 'gen-'));
  for (const [k, v] of Object.entries(p.files)) { mkdirSync(dirname(join(dir, k)), { recursive: true }); writeFileSync(join(dir, k), v); }
  symlinkSync(NM, join(dir, 'node_modules'));
  return dir;
}

describe('code generation (all 3 samples)', () => {
  it.each(SAMPLES)('%s: converts every operation into a tool', async (f) => {
    const p = await gen(f);
    expect(p.summary.operationsConverted).toBe(p.summary.operationsTotal);
    expect(p.summary.operationsSkipped).toEqual([]);
    expect(new Set(p.manifest.operations.map((o: any) => o.toolName)).size).toBe(p.summary.operationsTotal);
    expect(Object.keys(p.files)).toEqual(expect.arrayContaining(['package.json', 'tsconfig.json', 'README.md', '.env.example', 'src/manifest.ts', 'src/runtime.ts', 'src/index.ts', 'mock/mock-server.ts', 'test/server.test.ts']));
  });

  it.each(SAMPLES)('%s: snapshot of the generated manifest + README', async (f) => {
    const p = await gen(f);
    expect(p.files['src/manifest.ts']).toMatchSnapshot('manifest');
    expect(p.files['README.md']).toMatchSnapshot('readme');
    expect(p.files['.env.example']).toMatchSnapshot('env');
  });
  it('snapshot of the static runtime + server templates (guards accidental changes)', async () => {
    const p = await gen(SAMPLES[0]);
    expect(p.files['src/runtime.ts']).toMatchSnapshot('runtime');
    expect(p.files['src/index.ts']).toMatchSnapshot('index');
  });

  it('detects pagination styles and auth env vars', async () => {
    const pets = await gen('pet-adoption.oas3.yaml');
    expect(pets.manifest.operations.find((o: any) => o.toolName === 'list_pets').pagination.style).toBe('offset');
    expect(pets.summary.authSchemes).toEqual([{ name: 'ApiKeyAuth', kind: 'apiKey', env: ['API_KEY'] }]);
    const tasks = await gen('task-tracker.swagger2.json');
    expect(tasks.manifest.operations.find((o: any) => o.toolName === 'list_projects').pagination.style).toBe('page');
    const bill = await gen('billing.oas31.yaml');
    expect(bill.manifest.operations.find((o: any) => o.toolName === 'list_customers').pagination.style).toBe('cursor');
    expect(bill.summary.authSchemes.find((s) => s.kind === 'oauth2-cc')!.env).toEqual(expect.arrayContaining(['OAUTH2_CLIENT_ID', 'OAUTH2_CLIENT_SECRET']));
    expect(bill.files['.env.example']).toContain('OAUTH2_CLIENT_SECRET=');
  });

  it('tag grouping yields one tool per tag with an operation enum', async () => {
    const p = await gen('billing.oas31.yaml', 'tag');
    expect(p.summary.tools).toBe(4);
    expect(p.manifest.groups.map((g: any) => g.name).sort()).toEqual(['customers', 'invoices', 'payments', 'reporting']);
    expect(p.manifest.groups.flatMap((g: any) => g.operations)).toHaveLength(13);
  });

  it('zip contains the whole project under <name>/', async () => {
    const p = await gen(SAMPLES[1]);
    const z = unzipSync(new Uint8Array(zipProject(p)));
    expect(Object.keys(z).sort()).toEqual(Object.keys(p.files).map((k) => `${p.name}/${k}`).sort());
    expect(strFromU8(z[`${p.name}/package.json`])).toContain('@modelcontextprotocol/sdk');
  });
});

describe('generated projects compile with tsc and their own tests pass', () => {
  const tsc = join(NM, 'typescript/bin/tsc');
  const cases: [string, 'operation' | 'tag'][] = [['pet-adoption.oas3.yaml', 'operation'], ['task-tracker.swagger2.json', 'operation'], ['billing.oas31.yaml', 'operation'], ['billing.oas31.yaml', 'tag']];
  it.each(cases)('%s (%s)', async (f, mode) => {
    const dir = materialize(await gen(f, mode));
    execFileSync(process.execPath, [tsc, '-p', dir], { stdio: 'pipe' }); // strict compile + emit, throws on any type error
    const out = execFileSync(process.execPath, ['--test', join(dir, 'dist/test/server.test.js')], { cwd: dir, encoding: 'utf8', stdio: 'pipe' });
    const pass = Number(/# pass (\d+)/.exec(out)![1]), fail = Number(/# fail (\d+)/.exec(out)![1]);
    expect(fail).toBe(0);
    expect(pass).toBeGreaterThan(10);
  }, 120_000);
});
