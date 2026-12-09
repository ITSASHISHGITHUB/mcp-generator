import Typography from '@mui/material/Typography';
import { MODE } from '@/utils/env';

export default function Footer() {
  return (
    <Typography variant="caption" color="text.secondary" component="footer" sx={{ display: 'block', textAlign: 'center', py: 3 }}>
      API Discovery & MCP Generator &middot; portfolio project by Ashish Yadav &middot; {MODE === 'static' ? 'figures are a snapshot of real local runs' : 'connected to live API'}
    </Typography>
  );
}
