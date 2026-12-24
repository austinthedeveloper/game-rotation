import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const page = (name: string) => fileURLToPath(new URL(`./web/${name}.html`, import.meta.url));

export default defineConfig({
  root: 'web',
  appType: 'mpa',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rolldownOptions: { input: { index: page('index'), setup: page('setup'), studio: page('studio'), phone: page('phone') } },
  },
  server: { fs: { allow: ['.', '../shared', '../node_modules/vite'] } }, // not the games
});
