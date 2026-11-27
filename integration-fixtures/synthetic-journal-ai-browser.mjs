import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { chromium } from '@playwright/test';

const token = process.env.SYNTHETIC_UI_TOKEN;
const backend = process.env.SYNTHETIC_UI_BACKEND;
const journalId = '43000000-0000-4000-8000-000000000001';
if (!token || !/^http:\/\/127\.0\.0\.1:\d+$/.test(backend ?? ''))
  throw new Error('synthetic fixture configuration missing');
const temporary = createServer();
await new Promise((resolve) => temporary.listen(0, '127.0.0.1', resolve));
const port = temporary.address().port;
await new Promise((resolve) => temporary.close(resolve));
const child = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
  {
    env: {
      ...process.env,
      NODE_ENV: 'development',
      VITE_SYNTHETIC_JOURNAL_REVIEW: 'true',
      FINANCE_API_PROXY_TARGET: backend,
    },
    stdio: 'ignore',
  },
);
let browser;
try {
  const origin = `http://127.0.0.1:${port}`;
  let ready = false;
  for (let i = 0; i < 150; i++) {
    try {
      if ((await fetch(origin)).ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  if (!ready) throw new Error('Vite did not start');
  browser = await chromium.launch({
    headless: true,
    executablePath: '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 } });
  await page.route(`**/finance/journals/${journalId}`, async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    await route.fulfill({
      status: 200,
      json: {
        journalId,
        type: 'investment',
        occurredAt: '2026-11-04T10:30:00.000',
        timeZone: 'UTC',
        createdAt: '2026-11-04T10:31:00Z',
        updatedAt: '2026-11-04T10:31:00Z',
        revision: 4,
        assetName: 'A기업',
        action: 'buy',
        reasoning: 'Synthetic note',
        emotion: '불안',
      },
    });
  });
  await page.goto(`${origin}/app/journal/${journalId}`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'AI 복기' }).waitFor();
  await page.getByRole('button', { name: 'AI 복기 시작' }).click();
  await page
    .getByRole('alert')
    .getByText('복기를 불러오지 못했습니다. 다시 시도해 주세요.')
    .waitFor();
  await page.evaluate(
    (value) => sessionStorage.setItem('syntheticJournalReviewToken', value),
    token,
  );
  await page.getByRole('button', { name: 'AI 복기 시작' }).click();
  await page.getByRole('heading', { name: '기록된 사실' }).waitFor();
  await page.getByRole('heading', { name: '사용자 판단' }).waitFor();
  await page.getByRole('heading', { name: '확인되지 않은 가정' }).waitFor();
  await page.getByRole('heading', { name: '누락 근거와 복기 질문' }).waitFor();
  await page.getByRole('heading', { name: '출처' }).waitFor();
  if (!(await page.locator('body').innerText()).includes('revision 4'))
    throw new Error('source revision missing');
  if (!(await page.locator('body').innerText()).includes('A기업'))
    throw new Error('source journal missing');
  const staleStatus = await page.evaluate(
    async ({ id, token: credential }) => {
      const response = await fetch(`/finance/journals/${id}/synthetic-ai-review`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${credential}`, 'X-Synthetic-Journal-Revision': '3' },
      });
      return response.status;
    },
    { id: journalId, token },
  );
  if (staleStatus !== 409) throw new Error('stale revision was not rejected');
  await page.screenshot({ path: process.env.SYNTHETIC_UI_SCREENSHOT, fullPage: true });
  console.log(
    'synthetic browser: unauthorized alert PASS; Korean result and source PASS; stale revision 409 PASS',
  );
} finally {
  await browser?.close();
  child.kill('SIGTERM');
}
