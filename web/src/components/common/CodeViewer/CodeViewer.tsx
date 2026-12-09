import Box from '@mui/material/Box';

export default function CodeViewer({ code, maxHeight = 460 }: { code: string; maxHeight?: number }) {
  const lines = code.split('\n');
  return (
    <Box sx={{ display: 'flex', bgcolor: '#0a0f24', border: '1px solid #222c52', borderRadius: 2, overflow: 'auto', maxHeight, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12, lineHeight: 1.55 }}>
      <Box component="pre" sx={{ m: 0, p: 1.5, color: '#4b5a8f', textAlign: 'right', userSelect: 'none', borderRight: '1px solid #222c52' }}>{lines.map((_, i) => i + 1).join('\n')}</Box>
      <Box component="pre" sx={{ m: 0, p: 1.5, flex: 1, whiteSpace: 'pre', color: '#dbe4ff' }}>{code}</Box>
    </Box>
  );
}
