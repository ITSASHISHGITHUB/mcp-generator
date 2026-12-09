import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { buildProject } from '../codegen/builder';
import { toolNames, snake } from '../openapi/naming';
import { loadSpec, SpecError } from '../openapi/parse';
import { exampleFor, toJsonSchema } from '../openapi/schema';

import { SAMPLES, sample } from './helpers';

describe('spec loading, validation and normalization', () => {
  it('detects format and counts operations for all three samples', async () => {
    const m = await Promise.all(SAMPLES.map(async (f) => loadSpec(sample(f))));
    expect(m.map((x) => x.format)).toEqual(['openapi3.0', 'swagger2', 'openapi3.1']);
    expect(m.map((x) => x.operations.length)).toEqual([10, 12, 13]);
    expect(m.map((x) => x.baseUrl)).toEqual(['https://api.pets.example.test/v1', 'https://api.tasks.example.test/api/v2', 'https://billing.example.test/api']);
  });
  it('maps every auth scheme kind', async () => {
    const kinds = (await Promise.all(SAMPLES.map((f) => loadSpec(sample(f))))).flatMap((x) => x.schemes.map((s) => s.kind));
    expect(kinds.sort()).toEqual(['apiKey', 'apiKey', 'http-basic', 'http-bearer', 'oauth2-cc']);
  });
  it('converts Swagger 2 body + formData parameters', async () => {
    const m = await loadSpec(sample('task-tracker.swagger2.json'));
    const create = m.operations.find((o) => o.operationId === 'createTask')!;
    expect(create.body?.contentType).toBe('application/json');
    expect(create.params.map((p) => p.name)).toEqual(['projectId']);
    const form = m.operations.find((o) => o.operationId === 'requestToken')!;
    expect(form.body?.contentType).toBe('application/x-www-form-urlencoded');
    expect(form.body?.schema.required).toEqual(['username', 'password']);
    expect(form.security).toEqual([]); // security: [] overrides the global default
    expect(m.operations.find((o) => o.operationId === 'exportTasks')!.security).toEqual([['apiKeyQuery']]);
  });
  it('keeps OpenAPI 3.1 oneOf / type arrays and converts 3.0 nullable', async () => {
    const m = await loadSpec(sample('billing.oas31.yaml'));
    const pay = m.operations.find((o) => o.operationId === 'createPayment')!;
    expect(pay.body!.schema.properties.method.oneOf).toHaveLength(2);
    expect(toJsonSchema({ type: 'string', nullable: true })).toEqual({ type: ['string', 'null'] });
    expect(toJsonSchema({ type: 'number', minimum: 0, exclusiveMinimum: true })).toEqual({ type: 'number', exclusiveMinimum: 0 });
  });
  it('rejects malformed, non-spec and invalid documents with details', async () => {
    await expect(loadSpec('{{{ nope')).rejects.toBeInstanceOf(SpecError);
    await expect(loadSpec('hello: world')).rejects.toThrow(/not a Swagger/);
    await expect(loadSpec(JSON.stringify({ openapi: '3.0.3', info: { title: 'x' }, paths: {} }))).rejects.toBeInstanceOf(SpecError); // info.version missing
  });
  it('does not resolve external $refs (no local file / URL reads): they are ignored, not read', async () => {
    const spec = { openapi: '3.0.3', info: { title: 'x', version: '1' }, paths: { '/a': { get: { responses: { '200': { description: 'ok', content: { 'application/json': { schema: { $ref: 'file:///etc/passwd' } } } } } } } } };
    const m = await loadSpec(JSON.stringify(spec));
    expect(m.operations[0].responseSchema).toEqual({}); // ref ignored, never dereferenced
    expect(JSON.stringify(m)).not.toMatch(/root:/);
  });
  it('flags multipart/file operations as unsupported instead of generating broken tools', async () => {
    const spec = { openapi: '3.0.3', info: { title: 'x', version: '1' }, paths: { '/up': { post: { operationId: 'upload', requestBody: { content: { 'multipart/form-data': { schema: { type: 'object' } } } }, responses: { '204': { description: 'ok' } } } }, '/ok': { get: { responses: { '200': { description: 'ok' } } } } } };
    const p = buildProject(await loadSpec(JSON.stringify(spec)));
    expect(p.summary.operationsConverted).toBe(1);
    expect(p.summary.operationsSkipped[0].reason).toMatch(/multipart/);
  });
});

describe('naming and examples', () => {
  it('snake-cases operation ids and de-duplicates', () => {
    expect(snake('listPetPhotos')).toBe('list_pet_photos');
    expect(toolNames([{ operationId: 'getX', method: 'GET', path: '/a' }, { operationId: 'getX', method: 'GET', path: '/b' }, { method: 'GET', path: '/users/{id}/posts' }])).toEqual(['get_x', 'get_x_2', 'get_by_id_posts'].map((n, i) => (i === 2 ? 'get_users_by_id_posts' : n)));
  });
  it('generated example arguments validate against every tool input schema', async () => {
    const ajv = new (Ajv as any)({ allErrors: true, strict: false });
    (addFormats as any)(ajv);
    for (const f of SAMPLES) {
      const p = buildProject(await loadSpec(sample(f)));
      for (const op of p.manifest.operations) {
        const v = ajv.compile(op.inputSchema);
        expect([f, op.toolName, v(op.example) ? 'ok' : JSON.stringify(v.errors)]).toEqual([f, op.toolName, 'ok']);
      }
    }
  });
  it('exampleFor honours enums, formats and required fields', () => {
    expect(exampleFor({ type: 'object', required: ['e', 'd'], properties: { e: { enum: ['a', 'b'] }, d: { type: 'string', format: 'date' }, extra: { type: 'integer' } } })).toMatchObject({ e: 'a', d: '2025-01-15' });
  });
});
