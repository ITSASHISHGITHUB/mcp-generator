'use client';
import Box from '@mui/material/Box';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import WakeBanner from '@/components/common/WakeBanner/WakeBanner';
import Footer from '@/layout/footer/Footer';
import Header from '@/layout/header/Header';
import SideNav, { NAV_WIDTH } from '@/layout/components/SideNav/SideNav';
import { useAppDispatch, useAppSelector } from '@/lib/store/hooks';
import { hydrate } from '@/lib/store/slices/auth.slice';
import { APP_KEY, MODE } from '@/utils/env';

/** Hydrates the session, gates pages behind the login page in server mode, and renders the app shell. */
export default function LayoutProviderComponent({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const path = (usePathname() || '/').replace(/\/$/, '');
  const { token, user, hydrated } = useAppSelector((s) => s.auth);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try { dispatch(hydrate(JSON.parse(localStorage.getItem(`${APP_KEY}.session`) || 'null'))); } catch { dispatch(hydrate(null)); }
  }, [dispatch]);
  useEffect(() => {
    if (hydrated) localStorage.setItem(`${APP_KEY}.session`, JSON.stringify(token ? { token, user } : null));
  }, [token, user, hydrated]);

  const needsLogin = MODE === 'server' && !token;
  useEffect(() => { if (hydrated && needsLogin && path !== '/login') router.replace('/login'); }, [hydrated, needsLogin, path, router]);

  if (path === '/login' || needsLogin) return <>{hydrated ? children : null}<WakeBanner /></>;
  return (
    <Box sx={{ display: 'flex' }}>
      <SideNav open={open} onClose={() => setOpen(false)} />
      <Box sx={{ flex: 1, minWidth: 0, ml: { md: `${NAV_WIDTH}px` } }}>
        <Header onMenu={() => setOpen(true)} />
        <WakeBanner />
        <Box component="main" sx={{ p: { xs: 2, md: 4 }, maxWidth: 1280, mx: 'auto' }}>{children}</Box>
        <Footer />
      </Box>
    </Box>
  );
}
