import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleDestroy } from '@nestjs/common';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { ChildProcess, spawn } from 'child_process';
import { randomBytes } from 'crypto';
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'fs';
import { createServer } from 'net';
import { tmpdir } from 'os';
import { dirname, join } from 'path';
import * as ts from 'typescript';
import { GeneratorService } from '../generator/generator.service';

interface Session {
  id: string; dir: string; client: Client; mock: ChildProcess; mockPort: number; base: string; tools: any[];
  startedAt: number; lastUsed: number; calls: number; name: string;
}
const MAX_SESSIONS = Number(process.env.PLAYGROUND_MAX_SESSIONS || 4);
const IDLE_MS = Number(process.env.PLAYGROUND_IDLE_MS || 10 * 60_000);

const freePort = (from: number, to: number) => new Promise<number>(async (resolve, reject) => {
  for (let p = from; p <= to; p++) {
    const ok = await new Promise<boolean>((r) => { const s = createServer().once('error', () => r(false)).once('listening', () => s.close(() => r(true))); s.listen(p, '127.0.0.1'); });
    if (ok) return resolve(p);
  }
  reject(new Error('no free playground port'));
});

/**
 * Runs a generated MCP server + its generated mock API in sandboxed child processes:
 * private temp dir, scrubbed environment (only API_BASE_URL + demo credentials), heap cap, idle reaper, session cap.
 * NOTE: this is process isolation, not a container - there is no network or filesystem jail.
 */
@Injectable()
export class PlaygroundService implements OnModuleDestroy {
  private log = new Logger('Playground');
  private sessions = new Map<string, Session>();
  private reaper = setInterval(() => this.reap(), 30_000);
  constructor(private gen: GeneratorService) { this.reaper.unref(); }

  async onModuleDestroy() { clearInterval(this.reaper); await Promise.all([...this.sessions.keys()].map((id) => this.stop(id))); }

  private reap() { const now = Date.now(); for (const s of this.sessions.values()) if (now - s.lastUsed > IDLE_MS) this.stop(s.id); }

  async start(generationId: string) {
    const p = this.gen.get(generationId);
    while (this.sessions.size >= MAX_SESSIONS) { const oldest = [...this.sessions.values()].sort((a, b) => a.lastUsed - b.lastUsed)[0]; await this.stop(oldest.id); }
    const dir = mkdtempSync(join(tmpdir(), 'mcpgen-play-'));
    try {
      for (const [path, content] of Object.entries(p.files)) {
        if (!path.endsWith('.ts') || path.startsWith('test/')) continue;
        const out = join(dir, 'dist', path.replace(/\.ts$/, '.js'));
        mkdirSync(dirname(out), { recursive: true });
        writeFileSync(out, ts.transpileModule(content, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText);
      }
      const nm = process.env.NODE_MODULES_DIR || join(process.cwd(), 'node_modules');
      if (!existsSync(nm)) throw new Error('node_modules not found for the sandbox');
      symlinkSync(nm, join(dir, 'node_modules'));
      const mockPort = await freePort(Number(process.env.PLAYGROUND_PORT_FROM || 8640), Number(process.env.PLAYGROUND_PORT_TO || 8679));
      const mock = spawn(process.execPath, ['--max-old-space-size=96', join(dir, 'dist/mock/run.js')], { cwd: dir, env: { MOCK_PORT: String(mockPort), PATH: process.env.PATH || '' }, stdio: ['ignore', 'pipe', 'ignore'] });
      await new Promise<void>((res, rej) => {
        const t = setTimeout(() => rej(new Error('mock API did not start')), 8000);
        mock.stdout!.on('data', (d) => { if (String(d).includes('MOCK_LISTENING')) { clearTimeout(t); res(); } });
        mock.once('exit', () => rej(new Error('mock API exited')));
      });
      const basePath = new URL(p.manifest.api.baseUrl).pathname.replace(/\/$/, '');
      const base = `http://127.0.0.1:${mockPort}${basePath}`;
      // demo-only credentials for every scheme; the generated mock accepts any non-empty value (OAuth2 goes through the mock token endpoint)
      const creds: Record<string, string> = {};
      for (const a of p.manifest.auth) for (const [k, v] of Object.entries<string>(a.env)) if (v && !/URL|SCOPES/.test(v) && !(a.kind === 'oauth2-cc' && k === 'token')) creds[v] = 'demo-' + v.toLowerCase();
      const client = new Client({ name: 'playground', version: '1.0.0' });
      await client.connect(new StdioClientTransport({ command: process.execPath, args: ['--max-old-space-size=96', join(dir, 'dist/src/index.js')], cwd: dir, env: { API_BASE_URL: base, ...creds }, stderr: 'ignore' }));
      const tools = (await client.listTools()).tools;
      const id = 'pg_' + randomBytes(4).toString('hex');
      this.sessions.set(id, { id, dir, client, mock, mockPort, base, tools, startedAt: Date.now(), lastUsed: Date.now(), calls: 0, name: p.name });
      return { sessionId: id, mockBaseUrl: base, tools: tools.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })) };
    } catch (e) {
      rmSync(dir, { recursive: true, force: true });
      throw new BadRequestException(`playground failed to start: ${(e as Error).message}`);
    }
  }

  private get(id: string) { const s = this.sessions.get(id); if (!s) throw new NotFoundException('unknown or expired playground session'); return s; }

  async call(id: string, tool: string, args: Record<string, any> = {}) {
    const s = this.get(id);
    s.lastUsed = Date.now(); s.calls++;
    const t0 = performance.now();
    const result: any = await s.client.callTool({ name: tool, arguments: args }, undefined, { timeout: 20_000 }).catch((e) => ({ isError: true, content: [{ type: 'text', text: String(e.message) }] }));
    const latencyMs = Math.round((performance.now() - t0) * 10) / 10;
    const requests = await fetch(`http://127.0.0.1:${s.mockPort}/__mock/requests`).then((r) => r.json()).catch(() => []);
    return { isError: !!result.isError, latencyMs, content: result.content, upstreamRequests: (requests as any[]).filter((r) => !String(r.path).startsWith('/__mock')).slice(-3) };
  }

  info(id: string) { const s = this.get(id); return { sessionId: id, name: s.name, mockBaseUrl: s.base, calls: s.calls, startedAt: s.startedAt, tools: s.tools.length }; }
  count() { return this.sessions.size; }

  async stop(id: string) {
    const s = this.sessions.get(id);
    if (!s) return;
    this.sessions.delete(id);
    await s.client.close().catch(() => undefined);
    s.mock.kill('SIGKILL');
    rmSync(s.dir, { recursive: true, force: true });
  }
}
