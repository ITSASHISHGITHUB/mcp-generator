'use client';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import PageHeader from '@/components/common/PageHeader/PageHeader';
import StatCard from '@/components/common/StatCard/StatCard';
import { generatorService } from '@/services/generator/generator.service';
import { usePolling } from '@/hooks/usePolling.hook';
import { num } from '@/utils/format';

export default function ReportView() {
  const { data: r } = usePolling(() => generatorService.report(), 0);
  if (!r) return null;
  const pct = (x: number) => `${(x * 100).toFixed(0)}%`;
  return (
    <>
      <PageHeader title="Conversion report" subtitle={`Measured by the backend e2e suite on ${new Date(r.generatedAt).toISOString().slice(0, 10)} (Node ${r.node}): every bundled spec is converted in both tool layouts, then EVERY generated tool is called through a real MCP client against the generated mock API.`} />
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 3 }}>
        <StatCard label="Operations converted" value={`${r.total.operationsConverted}/${r.total.operationsTotal}`} hint={pct(r.conversionRate)} color="#34d399" />
        <StatCard label="Tool calls succeeded" value={`${r.total.callsSucceeded}/${r.total.callsAttempted}`} hint={pct(r.toolCallSuccessRate)} color="#34d399" />
        <StatCard label="Specs" value={r.total.specs} hint="Swagger 2, OAS 3.0, OAS 3.1" />
      </Box>
      <Paper sx={{ p: 1 }}>
        <Table size="small">
          <TableHead><TableRow><TableCell>Spec</TableCell><TableCell>Format</TableCell><TableCell>Layout</TableCell><TableCell align="right">Ops</TableCell><TableCell align="right">Tools</TableCell><TableCell align="right">Calls ok</TableCell><TableCell align="right">Gen time</TableCell><TableCell align="right">Files</TableCell><TableCell align="right">LOC</TableCell></TableRow></TableHead>
          <TableBody>{r.rows.map((x) => <TableRow key={x.spec + x.grouping}><TableCell>{x.spec}</TableCell><TableCell>{x.format}</TableCell><TableCell>{x.grouping}</TableCell><TableCell align="right">{x.operationsConverted}/{x.operationsTotal}</TableCell><TableCell align="right">{x.tools}</TableCell><TableCell align="right">{x.callsSucceeded}/{x.callsAttempted}</TableCell><TableCell align="right">{x.generationMs} ms</TableCell><TableCell align="right">{x.generatedFiles}</TableCell><TableCell align="right">{num(x.generatedLoc)}</TableCell></TableRow>)}</TableBody>
        </Table>
      </Paper>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>The mock API is generated from the same spec, so this proves the tools build valid requests and handle the spec-shaped responses; it does not prove behaviour against a real vendor API.</Typography>
    </>
  );
}
