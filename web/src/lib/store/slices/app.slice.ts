import { createSlice, PayloadAction } from '@reduxjs/toolkit';

/** `waking` is set by the HTTP client while it retries against a cold free-tier server. */
const slice = createSlice({
  name: 'app',
  initialState: { waking: false, attempt: 0, nextRetryMs: 0 },
  reducers: {
    wakeStart: (s, a: PayloadAction<{ attempt: number; nextRetryMs: number }>) => { s.waking = true; s.attempt = a.payload.attempt; s.nextRetryMs = a.payload.nextRetryMs; },
    wakeEnd: (s) => { s.waking = false; s.attempt = 0; },
  },
});
export const { wakeStart, wakeEnd } = slice.actions;
export default slice.reducer;
