'use client';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

export interface Series { name: string; color: string; values: (number | null)[] }

/** Dependency-free responsive SVG line chart. */
export default function LineChart({ title, labels, series, unit = '', height = 180 }: { title: string; labels: string[]; series: Series[]; unit?: string; height?: number }) {
  const W = 600, H = height, pad = { l: 36, r: 8, t: 8, b: 20 };
  const all = series.flatMap((s) => s.values.filter((v): v is number => v != null));
  const max = Math.max(1, ...all) * 1.1;
  const n = Math.max(1, labels.length - 1);
  const x = (i: number) => pad.l + ((W - pad.l - pad.r) * i) / n;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const ticks = [0, 0.5, 1].map((f) => max * f);
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
        <Typography variant="subtitle2" color="text.secondary">{title}</Typography>
        <Box sx={{ display: 'flex', gap: 1.5 }}>
          {series.map((s) => <Typography key={s.name} variant="caption" sx={{ color: s.color }}>&#9679; {s.name}</Typography>)}
        </Box>
      </Box>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={title}>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#222c52" />
            <text x={pad.l - 4} y={y(t) + 3} textAnchor="end" fontSize="9" fill="#7c89b8">{t >= 10 ? Math.round(t) : t.toFixed(1)}{unit}</text>
          </g>
        ))}
        {labels.map((l, i) => (i % Math.ceil(labels.length / 6) === 0 ? <text key={i} x={x(i)} y={H - 4} textAnchor="middle" fontSize="9" fill="#7c89b8">{l}</text> : null))}
        {series.map((s) => {
          const pts = s.values.map((v, i) => (v == null ? null : `${x(i)},${y(v)}`)).filter(Boolean);
          return pts.length > 1 ? <polyline key={s.name} points={pts.join(' ')} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" /> : pts.length === 1 ? <circle key={s.name} cx={Number(pts[0]!.split(',')[0])} cy={Number(pts[0]!.split(',')[1])} r="3" fill={s.color} /> : null;
        })}
      </svg>
    </Box>
  );
}
