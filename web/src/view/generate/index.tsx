'use client';
import { DownloadSimple, FlowArrow, Lightning } from '@phosphor-icons/react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Tab from '@mui/material/Tab';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Link from 'next/link';
import { useState } from 'react';
import CodeViewer from '@/components/common/CodeViewer/CodeViewer';
import PageHeader from '@/components/common/PageHeader/PageHeader';
import StatCard from '@/components/common/StatCard/StatCard';
import { usePolling } from '@/hooks/usePolling.hook';
import { GenerationModel } from '@/models/GenerationModel/Generation.model';
import { generatorService } from '@/services/generator/generator.service';
import type { Analysis, Generation } from '@/services/generator/interfaces/generator.interface';
import { IS_STATIC } from '@/utils/env';

export default function GenerateView() {
  const samples = usePolling(() => generatorService.samples(), 0);
  const [tab, setTab] = useState(0);
  const [sample, setSample] = useState('billing');
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [grouping, setGrouping] = useState<'operation' | 'tag'>('operation');
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [gen, setGen] = useState<Generation | null>(null);
  const [file, setFile] = useState<{ path: string; content: string } | null>(null);
  const [err, setErr] = useState<{ message: string; details?: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const wrap = async (fn: () => Promise<void>) => {
    setBusy(true); setErr(null);
    try { await fn(); } catch (e) { const m = e as Error & { message: string }; setErr({ message: m.message }); } finally { setBusy(false); }
  };
  const analyze = () => wrap(async () => {
    setGen(null); setFile(null);
    setAnalysis(await generatorService.analyze(tab === 0 ? { sampleId: sample } : tab === 1 ? { spec: text } : { url }));
  });
  const generate = () => wrap(async () => {
    const g = await generatorService.generate(analysis!.id, grouping);
    setGen(g);
    localStorage.setItem('mcp-generator.gen', JSON.stringify({ id: g.id, name: g.name }));
    await open(g, 'src/manifest.ts');
  });
  const open = async (g: Generation, path: string) => setFile({ path, content: await generatorService.file(g.id, path) });
  const m = gen ? new GenerationModel(gen) : null;
  return (
    <>
      <PageHeader title="Generate an MCP server" subtitle="Paste, upload or fetch an OpenAPI 3.x / Swagger 2 spec. The backend validates it, groups operations into tools, derives JSON Schemas and emits a ready-to-run TypeScript MCP server project." />
      <Paper sx={{ p: 2.5, mb: 3 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}><Tab label="Bundled samples" /><Tab label="Paste / upload" disabled={IS_STATIC} /><Tab label="From URL" disabled={IS_STATIC} /></Tabs>
        {tab === 0 && <TextField select fullWidth size="small" label="Sample spec" value={sample} onChange={(e) => setSample(e.target.value)}>{(samples.data ?? []).map((s) => <MenuItem key={s.id} value={s.id}>{s.label}</MenuItem>)}</TextField>}
        {tab === 1 && <Box sx={{ display: 'grid', gap: 1.5 }}>
          <Button component="label" variant="outlined" sx={{ justifySelf: 'start' }}>Upload .json / .yaml<input hidden type="file" accept=".json,.yaml,.yml" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setText(await f.text()); }} /></Button>
          <TextField multiline minRows={8} maxRows={14} label="Spec (JSON or YAML)" value={text} onChange={(e) => setText(e.target.value)} slotProps={{ htmlInput: { style: { fontFamily: 'monospace', fontSize: 12 } } }} /></Box>}
        {tab === 2 && <TextField fullWidth size="small" label="Spec URL (http/https; private addresses are blocked)" value={url} onChange={(e) => setUrl(e.target.value)} />}
        <Box sx={{ mt: 2 }}><Button variant="contained" onClick={analyze} disabled={busy} startIcon={<Lightning size={16} weight="fill" />}>{busy && !analysis ? 'Analyzing...' : 'Parse & validate'}</Button></Box>
      </Paper>
      {err && <Alert severity="error" sx={{ mb: 2 }}>{err.message}</Alert>}
      {analysis && (
        <Paper sx={{ p: 2.5, mb: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2, mb: 2 }}>
            <Box><Typography variant="h6">{analysis.title} <Chip size="small" label={`v${analysis.version}`} /> <Chip size="small" color="primary" variant="outlined" label={analysis.format} /></Typography>
              <Typography variant="body2" color="text.secondary">{analysis.baseUrl} &middot; {analysis.operations.length} operations &middot; auth: {analysis.securitySchemes.map((s) => `${s.name} (${s.kind})`).join(', ') || 'none'}</Typography></Box>
            <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
              <TextField select size="small" label="Tool layout" value={grouping} onChange={(e) => setGrouping(e.target.value as 'operation' | 'tag')} sx={{ minWidth: 200 }}><MenuItem value="operation">One tool per operation</MenuItem><MenuItem value="tag">Grouped by tag</MenuItem></TextField>
              <Button variant="contained" onClick={generate} disabled={busy}>{busy ? 'Generating...' : 'Generate project'}</Button>
            </Box>
          </Box>
          {analysis.warnings.map((w) => <Alert key={w} severity="warning" sx={{ mb: 1 }}>{w}</Alert>)}
          <Box sx={{ maxHeight: 260, overflow: 'auto' }}>
            <Table size="small"><TableHead><TableRow><TableCell>Method</TableCell><TableCell>Path</TableCell><TableCell>operationId</TableCell><TableCell>Auth</TableCell><TableCell>Summary</TableCell></TableRow></TableHead>
              <TableBody>{analysis.operations.map((o) => <TableRow key={o.method + o.path}><TableCell><b>{o.method}</b></TableCell><TableCell><code>{o.path}</code></TableCell><TableCell>{o.operationId}</TableCell><TableCell>{o.auth.join(' | ') || 'public'}</TableCell><TableCell>{o.unsupported ? <Chip size="small" color="warning" label={o.unsupported} /> : o.summary}</TableCell></TableRow>)}</TableBody></Table>
          </Box>
        </Paper>
      )}
      {gen && m && (
        <Box sx={{ display: 'grid', gap: 2 }}>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <StatCard label="Operations converted" value={`${gen.summary.operationsConverted}/${gen.summary.operationsTotal}`} hint={`${m.conversionPct}%`} color="#34d399" />
            <StatCard label="MCP tools" value={gen.summary.tools} hint={gen.summary.grouping === 'tag' ? 'grouped by tag' : 'one per operation'} />
            <StatCard label="Files" value={gen.files.length} hint={`${(m.totalBytes / 1024).toFixed(0)} KB`} />
            <StatCard label="Paginated tools" value={gen.summary.paginated.length} hint="get next-page hints" />
          </Box>
          <Paper sx={{ p: 2.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
              <Typography variant="h6">{gen.name}</Typography>
              <Box sx={{ display: 'flex', gap: 1.5 }}>
                <Button variant="outlined" startIcon={<DownloadSimple size={16} />} onClick={() => wrap(() => generatorService.download(gen.id, gen.name))}>Download .zip</Button>
                <Button variant="contained" component={Link} href="/playground" startIcon={<FlowArrow size={16} />}>Open in playground</Button>
              </Box>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '260px 1fr' }, gap: 2 }}>
              <Box>{m.tree.map(([dir, files]) => (
                <Box key={dir} sx={{ mb: 1.5 }}>
                  <Typography variant="caption" color="text.secondary">{dir === '.' ? '(root)' : dir + '/'}</Typography>
                  {files.map((p) => <Button key={p} size="small" fullWidth sx={{ justifyContent: 'flex-start', color: file?.path === p ? 'primary.main' : 'text.primary' }} onClick={() => open(gen, p)}>{p.split('/').pop()}</Button>)}
                </Box>))}</Box>
              <Box><Typography variant="caption" color="text.secondary">{file?.path}</Typography><CodeViewer code={file?.content ?? ''} /></Box>
            </Box>
          </Paper>
        </Box>
      )}
    </>
  );
}
