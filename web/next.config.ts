import type { NextConfig } from 'next';

// NEXT_PUBLIC_STATIC=1 -> fully static export (GitHub Pages fallback) reading precomputed JSON from real runs.
const isStatic = process.env.NEXT_PUBLIC_STATIC === '1';
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

const nextConfig: NextConfig = {
  ...(isStatic ? { output: 'export', basePath, trailingSlash: true, images: { unoptimized: true } } : {}),
  turbopack: { root: __dirname },
};
export default nextConfig;
