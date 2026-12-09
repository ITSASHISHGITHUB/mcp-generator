import SwaggerParser from '@apidevtools/swagger-parser';
import { parse as parseYaml } from 'yaml';
import { ApiModel, AuthScheme, BodyDef, OpDef, ParamDef, ParamIn } from './model';
import { toJsonSchema } from './schema';

const METHODS = ['get', 'put', 'post', 'delete', 'patch', 'head', 'options'];

export class SpecError extends Error {
  constructor(message: string, public details: string[] = []) { super(message); }
}

/** Parses JSON or YAML text, validates it with swagger-parser (no external $ref resolution), and normalizes to ApiModel. */
export async function loadSpec(text: string): Promise<ApiModel> {
  if (!text || text.length > 3_000_000) throw new SpecError('spec is empty or larger than 3 MB');
  let doc: any;
  try { doc = parseYaml(text); } catch (e: any) { throw new SpecError('spec is not valid JSON/YAML', [String(e.message).split('\n')[0]]); }
  if (!doc || typeof doc !== 'object') throw new SpecError('spec must be an object');
  const format = doc.swagger === '2.0' ? 'swagger2' : typeof doc.openapi === 'string' && /^3\.0/.test(doc.openapi) ? 'openapi3.0' : typeof doc.openapi === 'string' && /^3\.1/.test(doc.openapi) ? 'openapi3.1' : null;
  if (!format) throw new SpecError('not a Swagger 2.0 / OpenAPI 3.0 / 3.1 document (missing "swagger" or "openapi" version)');
  let api: any;
  try {
    // external:false => never read local files or fetch URLs referenced from the spec
    api = await SwaggerParser.validate(structuredClone(doc), { resolve: { external: false }, dereference: { circular: 'ignore' } } as any);
  } catch (e: any) {
    throw new SpecError('spec failed validation', String(e.message).split('\n').filter(Boolean).slice(0, 12));
  }
  return normalize(api, format);
}

function normalize(api: any, format: ApiModel['format']): ApiModel {
  const warnings: string[] = [];
  const sw2 = format === 'swagger2';
  let baseUrl = '';
  if (sw2) baseUrl = `${(api.schemes && api.schemes[0]) || 'https'}://${api.host || 'localhost'}${api.basePath && api.basePath !== '/' ? api.basePath : ''}`;
  else {
    const s = api.servers?.[0];
    baseUrl = s ? String(s.url).replace(/\{(\w+)\}/g, (_: string, v: string) => s.variables?.[v]?.default ?? v) : 'http://localhost';
    if (!/^https?:/.test(baseUrl)) { warnings.push(`server url "${baseUrl}" is relative; set API_BASE_URL at runtime`); baseUrl = 'http://localhost' + baseUrl; }
  }
  baseUrl = baseUrl.replace(/\/$/, '');

  const schemes = Object.entries<any>((sw2 ? api.securityDefinitions : api.components?.securitySchemes) ?? {}).map(([name, d]) => toScheme(name, d, sw2, warnings));
  const globalSec: Record<string, string[]>[] = api.security ?? [];
  const operations: OpDef[] = [];
  for (const [path, item] of Object.entries<any>(api.paths ?? {})) {
    for (const m of METHODS) {
      const o = item[m];
      if (!o) continue;
      const op: OpDef = { operationId: o.operationId || '', method: m.toUpperCase(), path, summary: o.summary, description: o.description, tags: o.tags ?? [], deprecated: !!o.deprecated, params: [], security: [], scopes: {} };
      const merged = new Map<string, any>();
      for (const p of [...(item.parameters ?? []), ...(o.parameters ?? [])]) merged.set(`${p.in}:${p.name}`, p);
      let formProps: Record<string, any> = {}; const formReq: string[] = [];
      for (const p of merged.values()) {
        if (p.in === 'body') op.body = { required: !!p.required, contentType: 'application/json', schema: toJsonSchema(p.schema) };
        else if (p.in === 'formData') { formProps[p.name] = toJsonSchema({ type: p.type === 'file' ? 'string' : p.type, format: p.format, enum: p.enum, default: p.default }); if (p.required) formReq.push(p.name); if (p.type === 'file') op.unsupported = 'file upload (multipart) is not supported'; }
        else if (['path', 'query', 'header', 'cookie'].includes(p.in)) {
          const schema = toJsonSchema(sw2 ? { type: p.type, format: p.format, enum: p.enum, items: p.items, default: p.default, minimum: p.minimum, maximum: p.maximum, minLength: p.minLength, maxLength: p.maxLength, pattern: p.pattern } : p.schema ?? { type: 'string' });
          op.params.push({ name: p.name, in: p.in as ParamIn, required: p.in === 'path' ? true : !!p.required, schema, description: p.description } as ParamDef);
        }
      }
      if (Object.keys(formProps).length) op.body = { required: formReq.length > 0, contentType: 'application/x-www-form-urlencoded', schema: { type: 'object', properties: formProps, required: formReq } };
      if (!sw2 && o.requestBody) {
        const content = o.requestBody.content ?? {};
        const jsonKey = Object.keys(content).find((k) => /json/i.test(k));
        const formKey = Object.keys(content).find((k) => k === 'application/x-www-form-urlencoded');
        const key = jsonKey ?? formKey;
        if (key) op.body = { required: !!o.requestBody.required, contentType: jsonKey ? 'application/json' : 'application/x-www-form-urlencoded', schema: toJsonSchema(content[key].schema ?? {}) };
        else if (Object.keys(content).length) op.unsupported = `request body media type ${Object.keys(content)[0]} is not supported`;
      }
      if (sw2) {
        const consumes: string[] = o.consumes ?? api.consumes ?? [];
        if (op.body && op.body.contentType === 'application/json' && consumes.length && !consumes.some((c) => /json/.test(c)) && consumes.includes('application/x-www-form-urlencoded')) op.body.contentType = 'application/x-www-form-urlencoded';
      }
      const ok = Object.keys(o.responses ?? {}).find((c) => /^2/.test(c));
      if (ok) {
        op.successStatus = ok;
        const r = o.responses[ok];
        const sch = sw2 ? r.schema : r.content?.[Object.keys(r.content ?? {}).find((k) => /json/i.test(k)) ?? '']?.schema;
        if (sch) op.responseSchema = toJsonSchema(sch, 0, true);
      }
      const secs: Record<string, string[]>[] = o.security !== undefined ? o.security : globalSec;
      op.security = secs.map((r) => Object.keys(r));
      for (const r of secs) for (const [k, v] of Object.entries(r)) op.scopes[k] = [...new Set([...(op.scopes[k] ?? []), ...(v as string[])])];
      operations.push(op);
    }
  }
  return { format, title: api.info?.title ?? 'API', version: api.info?.version ?? '0.0.0', description: api.info?.description, baseUrl, schemes, operations, warnings };
}

function toScheme(name: string, d: any, sw2: boolean, warnings: string[]): AuthScheme {
  const base = { name, description: d.description };
  if (d.type === 'apiKey') return { ...base, kind: 'apiKey', in: d.in, keyName: d.name };
  if (sw2 && d.type === 'basic') return { ...base, kind: 'http-basic' };
  if (d.type === 'http' && /^bearer$/i.test(d.scheme)) return { ...base, kind: 'http-bearer' };
  if (d.type === 'http' && /^basic$/i.test(d.scheme)) return { ...base, kind: 'http-basic' };
  if (sw2 && d.type === 'oauth2' && d.flow === 'application') return { ...base, kind: 'oauth2-cc', tokenUrl: d.tokenUrl, scopes: Object.keys(d.scopes ?? {}) };
  if (!sw2 && d.type === 'oauth2' && d.flows?.clientCredentials) return { ...base, kind: 'oauth2-cc', tokenUrl: d.flows.clientCredentials.tokenUrl, scopes: Object.keys(d.flows.clientCredentials.scopes ?? {}) };
  if (d.type === 'openIdConnect') return { ...base, kind: 'http-bearer', note: 'OpenID Connect: supply an access token via env var' };
  warnings.push(`security scheme "${name}" (${d.type}${d.flow ? '/' + d.flow : ''}) is not supported; operations using it need manual auth`);
  return { ...base, kind: 'unsupported' };
}
