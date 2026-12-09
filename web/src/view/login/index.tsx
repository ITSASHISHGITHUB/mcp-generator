'use client';
import { SignIn } from '@phosphor-icons/react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAppDispatch } from '@/lib/store/hooks';
import { loggedIn } from '@/lib/store/slices/auth.slice';
import { authService } from '@/services/auth/auth.service';
import { DEMO_USERS } from '@/data/nav';
import { APP_TITLE } from '@/utils/env';

export default function LoginView() {
  const [username, setU] = useState('');
  const [password, setP] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const dispatch = useAppDispatch();
  const router = useRouter();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      const r = await authService.login(username, password);
      dispatch(loggedIn({ token: r.accessToken, user: r.user }));
      router.replace('/');
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2 }}>
      <Paper component="form" onSubmit={submit} sx={{ p: 4, width: 400, maxWidth: '100%', display: 'grid', gap: 2 }}>
        <Typography variant="h5">{APP_TITLE}</Typography>
        <Typography variant="body2" color="text.secondary">Sign in to the admin console.</Typography>
        <Alert severity="warning" icon={false} sx={{ fontSize: 12 }}>
          <b>Demo-only credentials</b> (public, seeded for this portfolio deployment):
          <Box sx={{ display: 'flex', gap: 1, mt: 1, flexWrap: 'wrap' }}>
            {DEMO_USERS.map((d) => <Chip key={d.username} size="small" label={`${d.username} / ${d.password}`} onClick={() => { setU(d.username); setP(d.password); }} />)}
          </Box>
        </Alert>
        <TextField label="Username" value={username} onChange={(e) => setU(e.target.value)} autoComplete="username" required />
        <TextField label="Password" type="password" value={password} onChange={(e) => setP(e.target.value)} autoComplete="current-password" required />
        {err && <Alert severity="error">{err}</Alert>}
        <Button type="submit" variant="contained" size="large" startIcon={<SignIn size={18} />} disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</Button>
      </Paper>
    </Box>
  );
}
