import Chip from '@mui/material/Chip';

const COLORS: Record<string, 'success' | 'error' | 'warning' | 'info' | 'default'> = {
  ok: 'success', up: 'success', closed: 'success', succeeded: 'success', completed: 'success', approved: 'success',
  error: 'error', down: 'error', open: 'error', failed: 'error', dead: 'error', rejected: 'error', timeout: 'error', unavailable: 'error', circuit_open: 'error',
  denied: 'warning', invalid: 'warning', rate_limited: 'warning', quota_exceeded: 'warning', half_open: 'warning', waiting_approval: 'warning', retrying: 'warning', cancelled: 'warning',
  running: 'info', queued: 'info', pending: 'info',
};
export default function StatusChip({ status }: { status: string }) {
  return <Chip size="small" label={status.replace(/_/g, ' ')} color={COLORS[status] || 'default'} variant="outlined" sx={{ fontWeight: 600, height: 22 }} />;
}
