import { readFileSync } from 'fs';
import { join } from 'path';
import { zipSync, strToU8 } from 'fflate';
import { ApiModel, AuthScheme, OpDef } from '../openapi/model';
import { envName, snake, toolNames } from '../openapi/naming';
import { exampleFor } from '../openapi/schema';

export type Grouping = 'operation' | 'tag';
export interface GenOptions { grouping?: Grouping; name?: string }
export interface Skipped { operationId: string; method: string; path: string; reason: string }
export interface GenSummary {
  name: string; title: string; version: string; format: string; grouping: Grouping;
  operationsTotal: number; operationsConverted: number; operationsSkipped: Skipped[]; tools: number;
  authSchemes: { name: string; kind: string; env: string[] }[]; paginated: string[]; warnings: string[];
}
export interface GeneratedProject { name: string; files: Record<string, string>; summary: GenSummary; manifest: any }

const tpl = (n: string) => readFileSync(join(__dirname, 'templates', n), 'utf8');
const PAGE_PARAMS: [RegExp, 'offset' | 'page' | 'cursor'][] = [[/^(cursor|next_cursor|after|page_token|starting_after|next_token)$/i, 'cursor'], [/^offset$/i, 'offset'], [/^(page|page_number)$/i, 'page']];

function schemeEnv(s: AuthScheme) {
  const p = envName(s.name).replace(/_AUTH$/, '');
  switch (s.kind) {
    case 'apiKey': return { value: p.endsWith('_KEY') ? p : `${p}_API_KEY` };
    case 'http-bearer': return { token: `${p}_TOKEN` };
    case 'http-basic': return { username: `${p}_USERNAME`, password: `${p}_PASSWORD` };
    case 'oauth2-cc': return { token: `${p}_ACCESS_TOKEN`, clientId: `${p}_CLIENT_ID`, clientSecret: `${p}_CLIENT_SECRET`, tokenUrlOverride: `${p}_TOKEN_URL`, scopes: `${p}_SCOPES` };
    default: return {};
  }
}

function buildOp(op: OpDef, toolName: string, schemeNames: Set<string>) {
  const params: any[] = [];
  const props: Record<string, any> = {};
  const required: string[] = [];
  const used = new Set<string>(['body']);
  for (const p of op.params) {
    if (p.in === 'header' && /^(authorization|content-type|accept)$/i.test(p.name)) continue;
    let arg = p.name;
    if (used.has(arg)) arg = `${p.in}_${p.name}`;
    used.add(arg);
    params.push({ arg, name: p.name, in: p.in, required: p.required });
    props[arg] = { ...p.schema, description: `${p.description ? p.description + ' ' : ''}(${p.in} parameter)`.trim() };
    if (p.required) required.push(arg);
  }
  if (op.body) {
    props.body = { ...op.body.schema, description: `Request body (${op.body.contentType})` };
    if (op.body.required) required.push('body');
  }
  const inputSchema = { type: 'object', properties: props, required, additionalProperties: false };
  const pgParams = params.filter((p) => p.in === 'query');
  let pagination: any = null;
  for (const [re, style] of PAGE_PARAMS) {
    const hit = pgParams.filter((p) => re.test(p.name));
    if (hit.length) { pagination = { style, params: pgParams.filter((p) => /^(limit|per_page|page_size|size|offset|page|cursor|next_cursor|after|page_token|starting_after|next_token)$/i.test(p.name)).map((p) => p.arg) }; break; }
  }
  if (pagination) pagination.hint = { cursor: 'Cursor pagination: pass the cursor returned by the previous page.', offset: 'Offset pagination: increase offset by the number of items returned.', page: 'Page pagination: increase page until no more results.' }[pagination.style as 'cursor'];
  const example: Record<string, any> = {};
  for (const arg of required) example[arg] = arg === 'body' ? exampleFor(props.body, 'body') : exampleFor(props[arg], arg);
  const sec = op.security.filter((alt) => alt.every((n) => schemeNames.has(n)));
  const desc = [
    op.summary || op.operationId || `${op.method} ${op.path}`,
    `HTTP ${op.method} ${op.path}.${op.description ? ' ' + op.description.replace(/\s+/g, ' ').slice(0, 240) : ''}`,
    op.security.length ? `Auth: ${op.security.map((a) => a.join('+')).join(' or ')} (credentials come from the server environment).` : 'Auth: none.',
    pagination ? `Pagination: ${pagination.hint} Response includes a "pagination" hint with the next arguments.` : '',
    op.deprecated ? 'DEPRECATED.' : '',
  ].filter(Boolean).join('\n');
  return {
    toolName, operationId: op.operationId || toolName, method: op.method, path: op.path, summary: op.summary || '', description: desc, tags: op.tags,
    params, body: op.body ? { contentType: op.body.contentType, required: op.body.required } : null, inputSchema,
    security: sec.length || !op.security.length ? sec : op.security, scopes: op.scopes, pagination, responseSchema: op.responseSchema ?? null, successStatus: op.successStatus ?? null, example,
  };
}

export function buildProject(model: ApiModel, opts: GenOptions = {}): GeneratedProject {
  const grouping: Grouping = opts.grouping ?? 'operation';
  const name = opts.name ? snake(opts.name).replace(/_/g, '-') : snake(model.title).replace(/_/g, '-').slice(0, 40) + '-mcp';
  const ok = model.operations.filter((o) => !o.unsupported);
  const skipped: Skipped[] = model.operations.filter((o) => o.unsupported).map((o) => ({ operationId: o.operationId, method: o.method, path: o.path, reason: o.unsupported! }));
  const names = toolNames(ok);
  const schemeNames = new Set(model.schemes.map((s) => s.name));
  const operations = ok.map((o, i) => buildOp(o, names[i], schemeNames));
  const auth = model.schemes.map((s) => ({ name: s.name, kind: s.kind, in: s.in, keyName: s.keyName, tokenUrl: s.tokenUrl, scopes: s.scopes, env: schemeEnv(s) }));
  const groups: { name: string; description: string; operations: string[] }[] = [];
  if (grouping === 'tag') {
    const by = new Map<string, string[]>();
    operations.forEach((op) => { const t = snake(op.tags[0] || op.path.split('/').filter(Boolean)[0] || 'default') || 'default'; (by.get(t) ?? by.set(t, []).get(t)!).push(op.toolName); });
    for (const [t, ops] of by) groups.push({ name: t, description: `${model.title}: ${t} operations. Choose one with "operation" and pass its arguments in "arguments".`, operations: ops });
  }
  const api = { title: model.title, version: model.version, description: model.description ?? '', baseUrl: model.baseUrl, serverName: name };
  const manifest = { api, mode: grouping, auth, operations, groups };
  const manifestTs = `// GENERATED from the OpenAPI spec "${model.title}" v${model.version} (${model.format}). Do not edit by hand.\nimport type { AuthScheme, Group, Operation } from './types';\n\n` +
    `export const API = ${JSON.stringify(api, null, 2)};\n\nexport const MODE: 'operation' | 'tag' = ${JSON.stringify(grouping)};\n\n` +
    `export const AUTH: AuthScheme[] = ${JSON.stringify(auth, null, 2)};\n\nexport const GROUPS: Group[] = ${JSON.stringify(groups, null, 2)};\n\n` +
    `export const OPERATIONS: Operation[] = ${JSON.stringify(operations, null, 2)};\n`;

  const envRows = auth.flatMap((a) => Object.entries(a.env).map(([k, v]) => ({ v: v as string, desc: `${a.name} (${a.kind}) ${k}` })));
  const pkg = {
    name, version: '1.0.0', private: true, description: `MCP server for the ${model.title} (generated)`,
    scripts: { build: 'tsc -p .', start: 'node dist/src/index.js', mock: 'node dist/mock/run.js', test: 'npm run build && node --test dist/test/*.test.js' },
    dependencies: { '@modelcontextprotocol/sdk': '^1.32.0', ajv: '^8.17.1', 'ajv-formats': '^3.0.1', zod: '^3.25.0' },
    devDependencies: { '@types/node': '^20.17.0', typescript: '^5.8.0' },
  };
  const tsconfig = { compilerOptions: { target: 'ES2022', module: 'commonjs', moduleResolution: 'node', strict: true, esModuleInterop: true, skipLibCheck: true, outDir: 'dist', rootDir: '.', types: ['node'] }, include: ['src', 'mock', 'test'] };
  const readme = [
    `# ${model.title} - MCP server`,
    '', `Generated from an ${model.format} spec (v${model.version}) by **MCP Generator**. ${operations.length} tool${operations.length === 1 ? '' : 's'} from ${model.operations.length} operations${grouping === 'tag' ? ` (grouped into ${groups.length} tools by tag)` : ' (one tool per operation)'}.`,
    '', '## Run', '```bash', 'npm install && npm run build', 'API_BASE_URL=https://your-api npm start      # stdio MCP server', '```',
    '', '## Claude Desktop / any MCP client config', '```json', JSON.stringify({ mcpServers: { [name]: { command: 'node', args: [`/absolute/path/to/${name}/dist/src/index.js`], env: Object.fromEntries([['API_BASE_URL', model.baseUrl], ...envRows.filter((r) => !/URL|SCOPES|ACCESS_TOKEN/.test(r.v)).map((r) => [r.v, '...'])]) } } }, null, 2), '```',
    '', '## Authentication (environment variables)', '', envRows.length ? '| Variable | Purpose |\n|---|---|\n' + envRows.map((r) => `| \`${r.v}\` | ${r.desc} |`).join('\n') : 'The API declares no security schemes.',
    '', 'Other variables: `API_BASE_URL` (default `' + model.baseUrl + '`), `API_TIMEOUT_MS` (default 15000).',
    '', '## Behaviour', '- Inputs are validated against the JSON Schema derived from the spec (ajv) before any request is made.',
    '- HTTP errors are mapped to structured MCP errors (`bad_request`, `unauthenticated`, `forbidden`, `not_found`, `rate_limited`, `upstream_error`, ...) with a hint.',
    '- Paginated operations append a `pagination` hint to the result with the arguments for the next page.',
    '', '## Mock API + tests', '`npm run mock` starts a spec-driven mock of the API (`MOCK_PORT`, prints `MOCK_LISTENING <port>`). `npm test` builds, then runs an MCP-client round trip over every tool against the mock.',
    '', '## Tools', '', ...operations.map((o) => `- \`${o.toolName}\` - ${o.method} ${o.path}${o.summary ? ' - ' + o.summary : ''}`),
    ...(skipped.length ? ['', '## Skipped operations', ...skipped.map((s) => `- ${s.method} ${s.path}: ${s.reason}`)] : []),
  ].join('\n') + '\n';
  const envExample = [`API_BASE_URL=${model.baseUrl}`, ...envRows.filter((r) => !/URL|SCOPES/.test(r.v)).map((r) => `${r.v}=`)].join('\n') + '\n';

  const files: Record<string, string> = {
    'package.json': JSON.stringify(pkg, null, 2) + '\n',
    'tsconfig.json': JSON.stringify(tsconfig, null, 2) + '\n',
    'README.md': readme,
    '.env.example': envExample,
    '.gitignore': 'node_modules\ndist\n.env\n',
    'src/manifest.ts': manifestTs,
    'src/types.ts': tpl('types.ts.txt'),
    'src/runtime.ts': tpl('runtime.ts.txt'),
    'src/index.ts': tpl('index.ts.txt'),
    'mock/mock-server.ts': tpl('mock-server.ts.txt'),
    'mock/run.ts': tpl('mock-run.ts.txt'),
    'test/server.test.ts': tpl('test.ts.txt'),
  };
  const summary: GenSummary = {
    name, title: model.title, version: model.version, format: model.format, grouping,
    operationsTotal: model.operations.length, operationsConverted: operations.length, operationsSkipped: skipped,
    tools: grouping === 'tag' ? groups.length : operations.length,
    authSchemes: auth.map((a) => ({ name: a.name, kind: a.kind, env: Object.values(a.env).filter(Boolean) as string[] })),
    paginated: operations.filter((o) => o.pagination).map((o) => o.toolName), warnings: model.warnings,
  };
  return { name, files, summary, manifest };
}

export function zipProject(p: GeneratedProject): Buffer {
  const entries: Record<string, Uint8Array> = {};
  for (const [path, content] of Object.entries(p.files)) entries[`${p.name}/${path}`] = strToU8(content);
  return Buffer.from(zipSync(entries, { level: 6 }));
}
