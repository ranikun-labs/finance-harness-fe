import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import type { ProxyOptions } from 'vite';

import { configDefaults, defineConfig } from 'vitest/config';

import { resolveFinanceApiBase } from './src/features/finance-api/financeApiBasePolicy';

const financeApiProxyTarget = process.env.FINANCE_API_PROXY_TARGET?.trim();
// Optional DEV seam for the reference-login/signup endpoints (/api/v1/auth/finance-reference/*).
const financeAuthProxyTarget = process.env.FINANCE_AUTH_PROXY_TARGET?.trim();

function buildFinanceProxy(): Record<string, ProxyOptions> {
  const proxy: Record<string, ProxyOptions> = {};
  const shared = { changeOrigin: false, secure: false };
  if (financeApiProxyTarget) {
    // Legacy same-origin contract (production shape) and the DEV `VITE_FINANCE_API_BASE=/api/finance`
    // path, rewritten onto the same backend `/finance/**` routes.
    proxy['/finance'] = { target: financeApiProxyTarget, ...shared };
    proxy['/api/finance'] = {
      target: financeApiProxyTarget,
      ...shared,
      rewrite: (requestPath) => requestPath.replace(/^\/api\/finance/, '/finance'),
    };
  }
  if (financeAuthProxyTarget) {
    proxy['/api/v1/auth/finance-reference'] = { target: financeAuthProxyTarget, ...shared };
  }
  return proxy;
}

const financeProxy = buildFinanceProxy();

export default defineConfig(({ mode, command }) => {
  const localEnv = loadEnv(mode, process.cwd(), '');
  if (
    command === 'serve' &&
    process.env.NODE_ENV !== 'production' &&
    (localEnv.VITE_LOCAL_GENERAL_ANALYSIS === 'true' || localEnv.VITE_SYNTHETIC_JOURNAL_REVIEW === 'true')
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
  // The synthetic conversation proxy is available only to the local dev server.
  const fixtureEnabled = command === 'serve' && process.env.NODE_ENV !== 'production' && localEnv.VITE_SYNTHETIC_CONVERSATION === 'true';
  const fixtureTarget = process.env.CONVERSATION_FIXTURE_TARGET?.trim();
  if (fixtureEnabled) {
    let url: URL;
    try { url = new URL(fixtureTarget ?? ''); } catch { throw new Error('Conversation fixture requires a loopback target'); }
    if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || url.username || url.password || url.pathname !== '/')
      throw new Error('Conversation fixture requires an HTTP 127.0.0.1 target');
  }
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  resolveFinanceApiBase(env.VITE_FINANCE_API_BASE);
  const serverProxy = { ...financeProxy };
  if (fixtureEnabled) serverProxy['/synthetic-conversations'] = {
    target: fixtureTarget!, changeOrigin: false,
    rewrite: (value: string) => value.replace(/^\/synthetic-conversations/, '/conversations'),
  };
  return {
    plugins: [react(), tailwindcss()],
    ...(Object.keys(serverProxy).length > 0 ? { server: { proxy: serverProxy } } : {}),
    ...(Object.keys(financeProxy).length > 0 ? { preview: { proxy: financeProxy } } : {}),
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
      exclude: [...configDefaults.exclude, 'e2e/**', 'e2e-same-origin/**'],
    },
  };
});
