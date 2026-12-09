export const API_URL = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');
export const IS_STATIC = process.env.NEXT_PUBLIC_STATIC === '1' || !API_URL;
/** 'server' when NEXT_PUBLIC_API_URL is set (and not forced static); otherwise precomputed JSON from real runs. */
export const MODE: 'server' | 'static' = IS_STATIC ? 'static' : 'server';
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';
export const APP_KEY = 'mcp-generator';
export const APP_TITLE = 'API Discovery & MCP Generator';
export const asset = (p: string) => `${BASE_PATH}${p}`;
