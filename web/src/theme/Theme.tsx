'use client';
import { createTheme } from '@mui/material/styles';
import { typography } from './Typography';

export const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#2dd4bf' },
    secondary: { main: '#f59e0b' },
    success: { main: '#34d399' },
    error: { main: '#fb7185' },
    background: { default: '#0b1020', paper: '#111833' },
    divider: '#222c52',
  },
  shape: { borderRadius: 12 },
  typography,
  components: {
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none', border: '1px solid #222c52' } } },
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiTableCell: { styleOverrides: { root: { borderColor: '#222c52', padding: '8px 12px' }, head: { color: '#9aa6d1', fontWeight: 600, fontSize: 12 } } },
  },
});
