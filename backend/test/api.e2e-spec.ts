import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createServer, Server } from 'http';
import { mkdtempSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { strFromU8, unzipSync } from 'fflate';
import request from 'supertest';
import { sample } from '../src/app/common/__tests__/helpers';

process.env.SQLITE_PATH = join(mkdtempSync(join(tmpdir(), 'mcpgen-e2e-')), 'g.db');
process.env.BCRYPT_COST = '4';

describe('MCP Generator API (e2e)', () => {
  let app: INestApplication; let dev: string; let viewer: string; let specSrv: Server;
  const api = (m: 'get' | 'post' | 'delete', url: string, tok?: string) => { const r = (request(app.getHttpServer()) as any)[m](url); return tok ? r.set('Authorization', `Bearer ${tok}`) : r; };
  const login = async (u: string, p: string) => (await request(app.getHttpServer()).post('/auth/login').send({ username: u, password: p })).body.accessToken;
  const text = (r: any) => JSON.parse(r.content[0].text);

  beforeAll(async () => {
    const { AppModule } = await import('../src/app/app.module');
    const { configure } = await import('../src/main');
    app = configure((await Test.createTestingModule({ imports: [AppModule] }).compile()).createNestApplication());
    await app.init();
    dev = await login('dev', 'dev-demo'); viewer = await login('viewer', 'viewer-demo');
    specSrv = createServer((_, res) => res.writeHead(200, { 'content-type': 'application/yaml' }).end(sample('pet-adoption.oas3.yaml'))).listen(8696, '127.0.0.1');
  });
  afterAll(async () => { specSrv.close(); await app.close(); });

  it('auth: 401 without token; viewer can read but not generate', async () => {
    await api('get', '/samples').expect(401);
    expect((await api('get', '/samples', viewer).expect(200)).body).toHaveLength(3);
    await api('post', '/specs/analyze', viewer).send({ sampleId: 'billing' }).expect(403);
  });

  it('analyzes a sample, pasted Swagger 2 text, and rejects invalid specs with details', async () => {
    const a = (await api('post', '/specs/analyze', dev).send({ sampleId: 'billing' }).expect(201)).body;
    expect(a).toMatchObject({ title: 'Invoice & Payments API', format: 'openapi3.1' });
    expect(a.operations).toHaveLength(13);
    const s2 = (await api('post', '/specs/analyze', dev).send({ spec: sample('task-tracker.swagger2.json') }).expect(201)).body;
    expect(s2.format).toBe('swagger2');
    const bad = await api('post', '/specs/analyze', dev).send({ spec: 'openapi: 3.0.3\ninfo: {title: x}\npaths: {}' });
    expect(bad.status).toBe(422);
    expect(bad.body.details.length).toBeGreaterThan(0);
    await api('post', '/specs/analyze', dev).send({}).expect(400);
  });

  it('fetches a spec by URL, with SSRF protection for private addresses', async () => {
    delete process.env.ALLOW_PRIVATE_URLS;
    const blocked = await api('post', '/specs/analyze', dev).send({ url: 'http://127.0.0.1:8696/spec.yaml' });
    expect(blocked.status).toBe(400);
    expect(JSON.stringify(blocked.body)).toMatch(/SSRF/);
    process.env.ALLOW_PRIVATE_URLS = '1';
    const ok = await api('post', '/specs/analyze', dev).send({ url: 'http://127.0.0.1:8696/spec.yaml' }).expect(201);
    expect(ok.body.title).toBe('Pet Adoption API');
    delete process.env.ALLOW_PRIVATE_URLS;
    await api('post', '/specs/analyze', dev).send({ url: 'file:///etc/passwd' }).expect(400);
  });

  it('generates a project, serves files and a zip download', async () => {
    const specId = (await api('post', '/specs/analyze', dev).send({ sampleId: 'task-tracker' })).body.id;
    const g = (await api('post', '/generate', dev).send({ specId, grouping: 'operation' }).expect(201)).body;
    expect(g.summary).toMatchObject({ operationsTotal: 12, operationsConverted: 12, tools: 12 });
    expect(g.files.map((f: any) => f.path)).toContain('src/manifest.ts');
    const f = (await api('get', `/generate/${g.id}/file?path=src/runtime.ts`, viewer).expect(200)).body;
    expect(f.content).toContain('export async function execute');
    await api('get', `/generate/${g.id}/file?path=../../etc/passwd`, viewer).expect(404);
    const z = await api('get', `/generate/${g.id}/download`, viewer).buffer(true).parse((res: any, cb: any) => { const c: Buffer[] = []; res.on('data', (d: Buffer) => c.push(d)); res.on('end', () => cb(null, Buffer.concat(c))); }).expect(200);
    expect(z.headers['content-type']).toBe('application/zip');
    const files = unzipSync(new Uint8Array(z.body));
    expect(strFromU8(files[`${g.name}/package.json`])).toContain(g.name);
  });

  it('playground: runs the generated MCP server against the generated mock API through a real MCP client', async () => {
    const specId = (await api('post', '/specs/analyze', dev).send({ sampleId: 'billing' })).body.id;
    const g = (await api('post', '/generate', dev).send({ specId }).expect(201)).body;
    await api('post', '/playground/start', viewer).send({ generationId: g.id }).expect(403);
    const s = (await api('post', '/playground/start', dev).send({ generationId: g.id }).expect(201)).body;
    expect(s.tools).toHaveLength(13);
    expect(s.mockBaseUrl).toMatch(/^http:\/\/127\.0\.0\.1:86[4-7]\d\/api$/);
    const list = (await api('post', `/playground/${s.sessionId}/call`, dev).send({ tool: 'list_customers', arguments: { limit: 2 } }).expect(201)).body;
    expect(list.isError).toBe(false);
    const parsed = text(list);
    expect(parsed.status).toBe(200);
    expect(parsed.pagination).toEqual(expect.objectContaining({ hasMore: true, nextArgs: { cursor: 'cursor_page_2' } })); // OAuth2 token fetched from the mock, cursor hint produced
    expect(list.upstreamRequests.map((r: any) => r.path).join()).toMatch(/\/api\/customers/);
    const create = (await api('post', `/playground/${s.sessionId}/call`, dev).send({ tool: 'create_invoice', arguments: g.tools.find((t: any) => t.toolName === 'create_invoice').example }).expect(201)).body;
    expect(create.isError).toBe(false);
    expect(text(create).data.customerId).toBe('customerId-1'); // body echoed by the mock => request body really was sent
    const bad = (await api('post', `/playground/${s.sessionId}/call`, dev).send({ tool: 'get_customer', arguments: { customerId: 'missing-7' } })).body;
    expect(bad.isError).toBe(true);
    expect(text(bad).error.kind).toBe('not_found');
    const inv = (await api('post', `/playground/${s.sessionId}/call`, dev).send({ tool: 'list_invoices', arguments: { status: 'bogus' } })).body;
    expect(text(inv).error.kind).toBe('invalid_arguments');
    await api('delete', `/playground/${s.sessionId}`, dev).expect(200);
    await api('get', `/playground/${s.sessionId}`, dev).expect(404);
  });
});
