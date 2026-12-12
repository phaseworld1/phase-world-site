import { defineConfig } from 'astro/config';

// PREVIEW=1 builds flat .html files for the private preview link.
const preview = process.env.PREVIEW === '1';

export default defineConfig({
  site: 'https://phaseworld.co',
  build: { format: preview ? 'file' : 'directory', assets: 'assets', inlineStylesheets: 'auto' },
  vite: { define: { 'import.meta.env.PREVIEW': JSON.stringify(preview), 'import.meta.env.THEME': JSON.stringify(process.env.THEME || '') } },
  devToolbar: { enabled: false },
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
});
