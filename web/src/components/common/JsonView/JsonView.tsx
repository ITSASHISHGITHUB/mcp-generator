import Box from '@mui/material/Box';

export default function JsonView({ value, maxHeight = 320 }: { value: unknown; maxHeight?: number }) {
  return (
    <Box component="pre" sx={{ m: 0, p: 1.5, bgcolor: '#0a0f24', border: '1px solid #222c52', borderRadius: 2, fontSize: 12, overflow: 'auto', maxHeight, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
      {typeof value === 'string' ? value : JSON.stringify(value, null, 2)}
    </Box>
  );
}
