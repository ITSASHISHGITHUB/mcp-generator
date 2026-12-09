'use client';
import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NAV } from '@/data/nav';
import { APP_TITLE } from '@/utils/env';

export const NAV_WIDTH = 232;

function Items({ onClick }: { onClick?: () => void }) {
  const path = (usePathname() || '/').replace(/\/$/, '') || '/';
  return (
    <Box sx={{ p: 1.5 }}>
      <Typography variant="subtitle2" sx={{ px: 1.5, py: 2, color: 'primary.main' }}>{APP_TITLE}</Typography>
      <List dense>
        {NAV.map(({ href, label, Icon }) => (
          <ListItemButton key={href} component={Link} href={href} selected={path === href} onClick={onClick} sx={{ borderRadius: 2, mb: 0.5 }}>
            <ListItemIcon sx={{ minWidth: 34 }}><Icon size={20} /></ListItemIcon>
            <ListItemText primary={label} slotProps={{ primary: { sx: { fontWeight: 600, fontSize: 13 } } }} />
          </ListItemButton>
        ))}
      </List>
    </Box>
  );
}

export default function SideNav({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <>
      <Drawer variant="permanent" sx={{ display: { xs: 'none', md: 'block' }, '& .MuiDrawer-paper': { width: NAV_WIDTH, borderRight: '1px solid #222c52', bgcolor: '#0d142b' } }} open>
        <Items />
      </Drawer>
      <Drawer variant="temporary" open={open} onClose={onClose} sx={{ display: { md: 'none' }, '& .MuiDrawer-paper': { width: NAV_WIDTH } }}>
        <Items onClick={onClose} />
      </Drawer>
    </>
  );
}
