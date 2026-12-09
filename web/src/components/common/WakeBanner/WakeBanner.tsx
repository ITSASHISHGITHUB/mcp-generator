'use client';
import Alert from '@mui/material/Alert';
import LinearProgress from '@mui/material/LinearProgress';
import { useAppSelector } from '@/lib/store/hooks';

export default function WakeBanner() {
  const { waking, attempt, nextRetryMs } = useAppSelector((s) => s.app);
  if (!waking) return null;
  return (
    <Alert severity="info" sx={{ borderRadius: 0 }}>
      Free-tier server waking up, retrying&hellip; (attempt {attempt}, next retry in {Math.round(nextRetryMs / 1000)}s). Cold starts can take up to a minute.
      <LinearProgress sx={{ mt: 1 }} />
    </Alert>
  );
}
