import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

export interface Bar { label: string; value: number; color?: string }

/** Horizontal bar list with values (accessible, no dependencies). */
export default function BarChart({ title, bars, unit = '' }: { title: string; bars: Bar[]; unit?: string }) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <Box>
      <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>{title}</Typography>
      {bars.map((b) => (
        <Box key={b.label} sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.75 }}>
          <Typography variant="caption" sx={{ width: 120, flexShrink: 0, overflow: 'hidden', textOverflow: 'ellipsis' }} title={b.label}>{b.label}</Typography>
          <Box sx={{ flex: 1, height: 14, bgcolor: '#0a0f24', borderRadius: 1, overflow: 'hidden' }}>
            <Box sx={{ width: `${(b.value / max) * 100}%`, height: '100%', bgcolor: b.color || 'primary.main' }} />
          </Box>
          <Typography variant="caption" sx={{ width: 64, textAlign: 'right' }}>{b.value.toLocaleString('en-US')}{unit}</Typography>
        </Box>
      ))}
      {!bars.length && <Typography variant="caption" color="text.secondary">no data yet</Typography>}
    </Box>
  );
}
