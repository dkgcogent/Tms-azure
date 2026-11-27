import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';

const SHELL_VENDOR =
  /\/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|@tanstack|react-hook-form|@hookform|zod|cookie|set-cookie-parser|turbo-stream)\//;

const APP_CHUNK =
  /\/src\/(app|shell|components|lib|hooks|styles|modules\/_shared|features\/(auth|dashboard|errors))\//;

export default defineConfig({
  plugins: [react()],
  // ONE env file for the whole suite: VITE_* variables are read from <repo>/.env (same file as the API).
  envDir: '../..',
  resolve: {
    // Module code sits outside apps/web, so bare imports would otherwise resolve from the repo-root node_modules
    // (which holds a different React). Force ONE copy of React/router for shell + all modules.
    dedupe: ['react', 'react-dom', 'react-router', 'react-router-dom', '@tanstack/react-query'],
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Module code lives at <repo>/modules/<m>/frontend (each module: frontend/ + backend/ side by side).
      '@modules': fileURLToPath(new URL('../../modules', import.meta.url)),
      // HRMS code imports its router through this shim (see modules/hrms/frontend/router.tsx).
      '@hrms/router': fileURLToPath(new URL('../../modules/hrms/frontend/router.tsx', import.meta.url)),
      // Finance code: its old '@/x' imports became '@finance/x' (= its legacy folder) and react-router-dom -> shim.
      // '@finance/router' must come before '@finance' (first match wins).
      // TMS code: react-router-dom -> shim; entry/styles imported as '@tms/legacy/...'.
      '@tms/router': fileURLToPath(new URL('../../modules/tms/frontend/router.tsx', import.meta.url)),
      '@tms/legacy': fileURLToPath(new URL('../../modules/tms/frontend/legacy', import.meta.url)),
      '@finance/router':fileURLToPath(new URL('../../modules/finance/frontend/router.tsx', import.meta.url)),
      '@finance/legacy': fileURLToPath(new URL('../../modules/finance/frontend/legacy', import.meta.url)),
      '@finance': fileURLToPath(new URL('../../modules/finance/frontend/legacy', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    // Module folders sit outside apps/web.
    fs: { allow: ['../..'] },
    proxy: {
      '/api': { target: 'http://localhost:5000', changeOrigin: true },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        // Keep each module in its own chunk; the shell must not pull antd / MUI / Tailwind module CSS.
        // Shared third-party code goes to 'vendor' first — otherwise Rollup can hoist React into the
        // first module chunk and the shell would load that module eagerly.
        manualChunks(id) {
          const p = id.replace(/\\/g, '/');
          if (p.includes('/node_modules/')) {
            // Only the shell's own libraries go to the eager 'vendor' chunk. Module-only libraries
            // (MUI, ApexCharts, xlsx, axios, antd, Tailwind helpers…) stay with the module that imports them.
            if (SHELL_VENDOR.test(p)) return 'vendor';
            return undefined;
          }
          // All eager suite code (shell, auth, dashboard, shared UI) is pinned to 'app'. Anything a module also
          // imports (e.g. HRMS's AuthContext uses @/features/auth) would otherwise be hoisted INTO that module's
          // chunk, and the shell would then load the whole module on every page.
          // Lazy suite pages (features/users, features/audit) stay unassigned so they keep their own chunks.
          if (APP_CHUNK.test(p) || p.includes('/packages/shared/')) return 'app';
          if (p.includes('/modules/tms/frontend/')) return 'mod-tms';
          if (p.includes('/modules/hrms/frontend/')) return 'mod-hrms';
          if (p.includes('/modules/finance/frontend/')) return 'mod-finance';
          return undefined;
        },
      },
    },
  },
});
