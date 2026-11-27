import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { configDefaults, defineConfig } from 'vitest/config';

const financeApiProxyTarget = process.env.FINANCE_API_PROXY_TARGET?.trim();

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), '');
  if (
    command === 'serve' &&
    process.env.NODE_ENV !== 'production' &&
    (env.VITE_LOCAL_GENERAL_ANALYSIS === 'true' || env.VITE_SYNTHETIC_JOURNAL_REVIEW === 'true')
  ) {
    let target: URL;
    try {
      target = new URL(financeApiProxyTarget ?? '');
    } catch {
      throw new Error('Local analysis requires a loopback FINANCE_API_PROXY_TARGET');
    }
    if (
      target.protocol !== 'http:' ||
      !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) ||
      target.username ||
      target.password
    )
      throw new Error('Local analysis requires an HTTP loopback proxy target');
  }
  const fixtureEnabled = command === 'serve' && process.env.NODE_ENV !== 'production' && env.VITE_SYNTHETIC_CONVERSATION === 'true';
  const fixtureTarget = process.env.CONVERSATION_FIXTURE_TARGET?.trim();
  if (fixtureEnabled) {
    let url: URL;
    try { url = new URL(fixtureTarget ?? ''); } catch { throw new Error('Conversation fixture requires a loopback target'); }
    if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || url.username || url.password || url.pathname !== '/')
      throw new Error('Conversation fixture requires an HTTP 127.0.0.1 target');
  }
  return {
    plugins: [react(), tailwindcss()],
    // Development-only LAN seam. The browser and application code keep the same-origin
    // `/finance/**` contract; the backend origin is supplied by the local environment once the
    // Mac mini target is known. No host or port is invented in the repository.
    ...((financeApiProxyTarget || fixtureEnabled) ? {
      server: { proxy: {
        ...(financeApiProxyTarget ? { '/finance': { target: financeApiProxyTarget, changeOrigin: false, secure: false } } : {}),
        ...(fixtureEnabled ? { '/synthetic-conversations': {
          target: fixtureTarget!, changeOrigin: false,
          rewrite: (value: string) => value.replace(/^\/synthetic-conversations/, '/conversations'),
          configure: (proxy) => { proxy.on('proxyReq', (request) => request.setHeader('x-fixture-actor', 'fixture-a')); },
        } } : {}),
      } },
      ...(financeApiProxyTarget ? { preview: { proxy: { '/finance': { target: financeApiProxyTarget, changeOrigin: false, secure: false } } } } : {}),
    } : {}),
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      globals: true,
      css: true,
      // e2e/는 Playwright 전용 스펙 — Vitest의 기본 include 패턴(*.spec.ts)에 걸려
      // test.describe()가 Vitest 러너 안에서 실행되며 죽는 것을 방지한다.
      exclude: [...configDefaults.exclude, 'e2e/**'],
    },
  };
});
