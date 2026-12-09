'use client';
import { Play, Power } from '@phosphor-icons/react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useEffect, useState } from 'react';
import JsonView from '@/components/common/JsonView/JsonView';
import PageHeader from '@/components/common/PageHeader/PageHeader';
import StatusChip from '@/components/common/StatusChip/StatusChip';
import { generatorService } from '@/services/generator/generator.service';
import type { PlaygroundCall, Recording } from '@/services/generator/interfaces/generator.interface';
import { IS_STATIC } from '@/utils/env';
import { ms } from '@/utils/format';

const SAMPLES = ['pet-adoption', 'task-tracker', 'billing'];

export default function PlaygroundView() {
  const [session, setSession] = useState<{ id: string; base: string } | null>(null);
  const [gen, setGen] = useState<{ id: string; name: string } | null>(null);
  const [tools, setTools] = useState<{ name: string; description?: string; example?: unknown }[]>([]);
  const [tool, setTool] = useState('');
  const [args, setArgs] = useState('{}');
  const [res, setRes] = useState<PlaygroundCall | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [sample, setSample] = useState('billing');
  const [recs, setRecs] = useState<Recording[]>([]);

  useEffect(() => { try { setGen(JSON.parse(localStorage.getItem('mcp-generator.gen') || 'null')); } catch { /* none */ } }, []);
  useEffect(() => { if (IS_STATIC) { const r = generatorService.recordings(sample); setRecs(r); setTools(r.map((x) => ({ name: x.tool, example: x.arguments }))); if (r[0]) { setTool(r[0].tool); setArgs(JSON.stringify(r[0].arguments, null, 2)); } setRes(null); } }, [sample]);
  useEffect(() => () => { /* sessions are reaped server-side when idle */ }, []);

  const start = async () => {
    setBusy(true); setErr('');
    try {
      const s = await generatorService.startPlayground(gen!.id);
      setSession({ id: s.sessionId, base: s.mockBaseUrl });
      setTools(s.tools.map((t) => ({ name: t.name, description: t.description })));
      setTool(s.tools[0]?.name ?? '');
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const call = async () => {
    setBusy(true); setErr(''); setRes(null);
    try {
      if (IS_STATIC) { const r = recs.find((x) => x.tool === tool); if (!r) throw new Error('Pick a recorded call'); setRes(r.result); }
      else setRes(await generatorService.call(session!.id, tool, JSON.parse(args || '{}')));
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const stop = async () => { if (session) { await generatorService.stop(session.id).catch(() => 0); setSession(null); setTools([]); } };
  const parsed = res?.content?.[0]?.text ? safeJson(res.content[0].text) : null;
  return (
    <>
      <PageHeader title="Playground" subtitle="Starts the generated MCP server in a sandboxed child process on the backend, connects a real MCP client over stdio, and points it at the generated mock API. Credentials are demo values." />
      {IS_STATIC && <Alert severity="info" sx={{ mb: 2 }}>Static snapshot: these are real recorded calls (one per generated tool) from the sandboxed backend run. <TextField select size="small" value={sample} onChange={(e) => setSample(e.target.value)} sx={{ ml: 2, minWidth: 160 }}>{SAMPLES.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}</TextField></Alert>}
      {!IS_STATIC && !session && <Alert severity={gen ? 'info' : 'warning'} sx={{ mb: 2 }} action={gen && <Button color="inherit" size="small" onClick={start} disabled={busy} startIcon={<Power size={14} />}>Start sandbox</Button>}>{gen ? <>Last generated project: <b>{gen.name}</b>.</> : 'Generate a project on the Generate page first.'}</Alert>}
      {session && <Alert severity="success" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={stop}>Stop</Button>}>Sandbox running. Mock API at <code>{session.base}</code></Alert>}
      {err && <Alert severity="error" sx={{ mb: 2 }}>{err}</Alert>}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '280px 1fr 1fr' }, gap: 2 }}>
        <Paper sx={{ maxHeight: 560, overflow: 'auto' }}><List dense>{tools.map((t) => <ListItemButton key={t.name} selected={tool === t.name} onClick={() => { setTool(t.name); if (IS_STATIC) setArgs(JSON.stringify(recs.find((r) => r.tool === t.name)?.arguments ?? {}, null, 2)); }}><ListItemText primary={t.name} slotProps={{ primary: { sx: { fontSize: 13, fontFamily: 'monospace' } } }} /></ListItemButton>)}{!tools.length && <Typography variant="caption" color="text.secondary" sx={{ p: 2, display: 'block' }}>No tools yet.</Typography>}</List></Paper>
        <Paper sx={{ p: 2, display: 'grid', gap: 1.5, alignContent: 'start' }}>
          <Typography variant="subtitle2" color="text.secondary">tools/call {tool}</Typography>
          <TextField multiline minRows={10} value={args} onChange={(e) => setArgs(e.target.value)} slotProps={{ htmlInput: { style: { fontFamily: 'monospace', fontSize: 12 } } }} />
          <Button variant="contained" startIcon={<Play size={16} weight="fill" />} onClick={call} disabled={busy || !tool || (!IS_STATIC && !session)}>{IS_STATIC ? 'Replay recorded call' : 'Call tool'}</Button>
        </Paper>
        <Paper sx={{ p: 2, display: 'grid', gap: 1.5, alignContent: 'start' }}>
          {res ? (<>
            <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}><StatusChip status={res.isError ? 'error' : 'ok'} /><span>{ms(res.latencyMs)}</span></Box>
            <JsonView value={parsed ?? res.content} maxHeight={300} />
            <Typography variant="subtitle2" color="text.secondary">HTTP requests the tool made to the mock API</Typography>
            {res.upstreamRequests.map((r, i) => <Box key={i} sx={{ fontFamily: 'monospace', fontSize: 12 }}>{r.method} {r.path} {r.auth ? `(auth: ${r.auth})` : ''}</Box>)}
          </>) : <Typography variant="body2" color="text.secondary">Result appears here.</Typography>}
        </Paper>
      </Box>
    </>
  );
}
function safeJson(s: string) { try { return JSON.parse(s); } catch { return s; } }
