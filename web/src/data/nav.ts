import { Code, FlowArrow, Gauge, type Icon } from '@phosphor-icons/react';

export const NAV: { href: string; label: string; Icon: Icon }[] = [
  { href: '/', label: 'Generate', Icon: Code },
  { href: '/playground', label: 'Playground', Icon: FlowArrow },
  { href: '/report', label: 'Conversion report', Icon: Gauge },
];
// Public demo credentials seeded by the backend for this portfolio deployment (not real secrets).
export const DEMO_USERS = [
  { username: 'dev', password: 'dev-demo' },
  { username: 'admin', password: 'admin-demo' },
  { username: 'viewer', password: 'viewer-demo' },
];
