// Boots the real API, runs every bundled sample through analyze -> generate -> playground (calling every tool),
// then writes the results to ../web/src/data/static + ../web/public/generated for the static GitHub-Pages build.
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const PORT = 8623, base = `http://127.0.0.1:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const J = { 'content-type': 'application/json' };
const web = path.join(__dirname, '../../web');
const out = path.join(web, 'src/data/static');

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-snap-'));
  const srv = spawn(process.execPath, ['dist/main.js'], { env: { ...process.env, PORT, SQLITE_PATH: path.join(dir, 'g.db'), BCRYPT_COST: '6', CORS_ORIGINS: 'http://localhost:3623' }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 80; i++) { try { if ((await fetch(base + '/health')).ok) break; } catch {} await sleep(250); }
    const tok = (await (await fetch(base + '/auth/login', { method: 'POST', headers: J, body: JSON.stringify({ username: 'dev', password: 'dev-demo' }) })).json()).accessToken;
    const H = { ...J, authorization: 'Bearer ' + tok };
    const post = async (p, b) => { const r = await fetch(base + p, { method: 'POST', headers: H, body: JSON.stringify(b) }); if (!r.ok) throw new Error(p + ' ' + r.status + ' ' + (await r.text())); return r.json(); };
    const samples = {}, recordings = {};
    fs.mkdirSync(path.join(web, 'public/generated'), { recursive: true });
    for (const id of ['pet-adoption', 'task-tracker', 'billing']) {
      const analysis = await post('/specs/analyze', { sampleId: id });
      const generation = await post('/generate', { specId: analysis.id, grouping: 'operation' });
      const files = {};
      for (const f of generation.files) files[f.path] = (await (await fetch(`${base}/generate/${generation.id}/file?path=${encodeURIComponent(f.path)}`, { headers: H })).json()).content;
      const zip = Buffer.from(await (await fetch(`${base}/generate/${generation.id}/download`, { headers: H })).arrayBuffer());
      fs.writeFileSync(path.join(web, 'public/generated', `${generation.name}.zip`), zip);
      samples[id] = { analysis, generation, files, zip: `${generation.name}.zip` };
      const s = await post('/playground/start', { generationId: generation.id });
      recordings[id] = [];
      for (const t of generation.tools) {
        const result = await post(`/playground/${s.sessionId}/call`, { tool: t.toolName, arguments: t.example });
        recordings[id].push({ tool: t.toolName, arguments: t.example, result });
      }
      await fetch(`${base}/playground/${s.sessionId}`, { method: 'DELETE', headers: H });
      console.log(id, generation.tools.length, 'tools,', recordings[id].filter((r) => !r.result.isError).length, 'ok calls');
    }
    fs.writeFileSync(path.join(out, 'samples.json'), JSON.stringify(samples));
    fs.writeFileSync(path.join(out, 'recordings.json'), JSON.stringify(recordings));
    fs.copyFileSync(path.join(__dirname, '../bench/conversion-report.json'), path.join(out, 'conversion-report.json'));
  } finally { srv.kill('SIGKILL'); }
})().catch((e) => { console.error(e); process.exit(1); });
