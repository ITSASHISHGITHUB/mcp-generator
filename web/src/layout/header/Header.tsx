'use client';
import { SignOut, List } from '@phosphor-icons/react';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { useRouter } from 'next/navigation';
import { useAppDispatch, useAppSelector } from '@/lib/store/hooks';
import { loggedOut } from '@/lib/store/slices/auth.slice';
import { APP_TITLE, MODE } from '@/utils/env';

export default function Header({ onMenu }: { onMenu: () => void }) {
  const user = useAppSelector((s) => s.auth.user);
  const dispatch = useAppDispatch();
  const router = useRouter();
  return (
    <AppBar position="sticky" color="transparent" elevation={0} sx={{ borderBottom: '1px solid #222c52', backdropFilter: 'blur(8px)' }}>
      <Toolbar sx={{ gap: 1.5 }}>
        <IconButton onClick={onMenu} sx={{ display: { md: 'none' } }} aria-label="menu"><List size={22} /></IconButton>
        <Typography variant="h6" sx={{ flex: 1 }}>{APP_TITLE}</Typography>
        <Chip size="small" color={MODE === 'server' ? 'success' : 'warning'} variant="outlined" label={MODE === 'server' ? 'live server' : 'static snapshot'} />
        {user && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="body2" color="text.secondary">{user.username} ({user.role})</Typography>
            <Button size="small" startIcon={<SignOut size={16} />} onClick={() => { dispatch(loggedOut()); router.push('/login'); }}>Sign out</Button>
          </Box>
        )}
      </Toolbar>
    </AppBar>
  );
}
