import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { AppProvider } from '@/providers/app/app.provider';
import LayoutProviderComponent from '@/layout/components/LayoutProviderComponent/LayoutProviderComponent';

const montserrat = localFont({
  src: '../../node_modules/@fontsource-variable/montserrat/files/montserrat-latin-wght-normal.woff2',
  variable: '--font-montserrat',
  weight: '100 900',
  display: 'swap',
});

const site = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3620';
const base = process.env.NEXT_PUBLIC_STATIC === '1' ? process.env.NEXT_PUBLIC_BASE_PATH || '' : '';
const TITLE = 'API Discovery & MCP Generator';
const DESC = 'Turn any OpenAPI/Swagger spec into a ready-to-run TypeScript MCP server, with a sandboxed playground and a generated mock API.';

export const metadata: Metadata = {
  metadataBase: new URL(site.replace(/\/$/, '') + base + '/'),
  title: { default: TITLE, template: `%s | ${TITLE}` },
  description: DESC,
  openGraph: { title: TITLE, description: DESC, type: 'website', images: [{ url: 'og.jpg', width: 1200, height: 630, alt: TITLE }] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESC, images: ['og.jpg'] },
};
export const viewport: Viewport = { themeColor: '#0b1020' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={montserrat.variable}>
      <body>
        <AppProvider>
          <LayoutProviderComponent>{children}</LayoutProviderComponent>
        </AppProvider>
      </body>
    </html>
  );
}
