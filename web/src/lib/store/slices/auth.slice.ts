import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface AuthState { token: string | null; user: { username: string; role: string } | null; hydrated: boolean }
const initial: AuthState = { token: null, user: null, hydrated: false };

const slice = createSlice({
  name: 'auth',
  initialState: initial,
  reducers: {
    hydrate: (s, a: PayloadAction<{ token: string; user: AuthState['user'] } | null>) => { if (a.payload) Object.assign(s, a.payload); s.hydrated = true; },
    loggedIn: (s, a: PayloadAction<{ token: string; user: NonNullable<AuthState['user']> }>) => { s.token = a.payload.token; s.user = a.payload.user; },
    loggedOut: (s) => { s.token = null; s.user = null; },
  },
});
export const { hydrate, loggedIn, loggedOut } = slice.actions;
export default slice.reducer;
