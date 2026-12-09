import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';

export default function StatCard({ label, value, hint, color }: { label: string; value: React.ReactNode; hint?: string; color?: string }) {
  return (
    <Paper sx={{ p: 2.25, flex: '1 1 180px', minWidth: 160 }}>
      <Typography variant="subtitle2" color="text.secondary">{label}</Typography>
      <Box sx={{ fontSize: 28, fontWeight: 700, mt: 0.5, color: color || 'text.primary', lineHeight: 1.15 }}>{value}</Box>
      {hint && <Typography variant="caption" color="text.secondary">{hint}</Typography>}
    </Paper>
  );
}
