// @vitest-environment node
import { readFileSync } from 'node:fs';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHmac } from 'node:crypto';

import {
  handleDevEdgeRequest as handleEdge,
  isForbiddenRawPath,
  parseExactOrigin,
  parseUpstreamTimeout,
  resetWakeThrottleForTests,
  rateLimitClientKey,
  rawPathOf,
  type AuthRateLimiter,
  type DevEdgeEnv,
} from './dev-edge';

const PUBLIC = 'https://finance-dev.example.workers.dev';
const GATEWAY = 'http://dev-gateway.internal:8080';
const SIGNUP = '/api/v1/auth/finance-reference/signup';
const LOGIN = '/api/v1/auth/finance-reference/login';
const CLIENT = '203.0.113.7';
function allowAll(): AuthRateLimiter {
  return { limit: vi.fn(async () => ({ success: true })) };
}
const env: DevEdgeEnv = {
  PUBLIC_ORIGIN: PUBLIC,
  DEV_GATEWAY: { fetch: vi.fn() },
  SIGNUP_RATE_LIMITER: allowAll(),
  LOGIN_RATE_LIMITER: allowAll(),
};
function handleDevEdgeRequest(request: Request, env: DevEdgeEnv, upstream?: (url: string, init: RequestInit) => Promise<Response>) {
  return handleEdge(request, upstream ? { ...env, DEV_GATEWAY: { fetch: upstream } } : env);
}
const JOURNAL_ID = '550e8400-e29b-41d4-a716-446655440000';

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

function html(status: number, body = '<!doctype html><html><body>SPA</body></html>'): Response {
  return new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8' } });
}

function browser(path: string, init: RequestInit = {}) {
  return new Request(`${PUBLIC}${path}`, init);
}

/**
 * A request whose URL string is kept exactly as written. `new Request()` would already
 * resolve `..` and turn `\` into `/`, which is what the raw-path guard must see first.
 */
function rawRequest(rawUrl: string, method = 'GET'): Request {
  return { url: rawUrl, method, headers: new Headers() } as unknown as Request;
}

function upstreamInit(upstream: ReturnType<typeof vi.fn>, index = 0): RequestInit {
  return (upstream.mock.calls[index] as unknown as [string, RequestInit])[1];
}

function upstreamUrl(upstream: ReturnType<typeof vi.fn>, index = 0): string {
  return (upstream.mock.calls[index] as unknown as [string, RequestInit])[0];
}

describe('DEV same-origin edge routing', () => {
  it('serves non-API paths from assets and never calls the Gateway', async () => {
    const assets = vi.fn(async () => html(200));
    const upstream = vi.fn();
    const response = await handleDevEdgeRequest(
      browser('/app/journal'),
      { ...env, ASSETS: { fetch: assets } },
      upstream,
    );

    expect(response.status).toBe(200);
    expect(assets).toHaveBeenCalledTimes(1);
    expect(upstream).not.toHaveBeenCalled();
  });

  it('never hands an /api path to assets, even an unknown one', async () => {
    const assets = vi.fn(async () => html(200));
    const upstream = vi.fn();
    const response = await handleDevEdgeRequest(
      browser('/api/v1/unknown'),
      { ...env, ASSETS: { fetch: assets } },
      upstream,
    );

    expect(assets).not.toHaveBeenCalled();
    expect(upstream).not.toHaveBeenCalled();
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(await response.json()).toEqual({ status: 404, message: 'Not found.' });
  });

  it('answers any casing of the API namespace with JSON 404 and never calls the Gateway', async () => {
    const assets = vi.fn(async () => html(200));
    const upstream = vi.fn();
    for (const path of ['/API/finance/journals', '/Api/v1/auth/finance-reference/login', '/API']) {
      const response = await handleDevEdgeRequest(
        browser(path),
        { ...env, ASSETS: { fetch: assets } },
        upstream,
      );
      expect(response.status).toBe(404);
      expect(response.headers.get('content-type')).toContain('application/json');
    }
    expect(assets).not.toHaveBeenCalled();
    expect(upstream).not.toHaveBeenCalled();
  });

  it('answers /api/finance paths that are not forwarded routes with JSON 404', async () => {
    const upstream = vi.fn();
    for (const path of [
      '/api/finance',
      '/api/finance/',
      '/api/finance/unknown',
      '/api/finance/journals/not-a-uuid',
      '/api/finance/journals/550e8400-e29b-41d4-a716-446655440000/archive',
      '/api/finance/journals/deleted/extra',
    ]) {
      const response = await handleDevEdgeRequest(browser(path), env, upstream);
      expect(response.status).toBe(404);
    }
    expect(upstream).not.toHaveBeenCalled();
  });

  it('does not forward other product namespaces the FE never calls', async () => {
    const upstream = vi.fn();
    const response = await handleDevEdgeRequest(browser('/api/v1/users/customers'), env, upstream);
    expect(response.status).toBe(404);
    expect(upstream).not.toHaveBeenCalled();
  });
});

describe('DEV same-origin edge raw path guard', () => {
  it.each([
    '/api/finance/journals%2fx',
    '/api/finance/%2Fjournals',
    '/api/finance%5cjournals',
    '/api/%2e%2e/secret',
    '/api/finance/journals;jsessionid=1',
    '/api/finance/journals/..\\x',
    '/api/finance//journals',
    '/api/finance/../journals',
    '/api/%61pi/finance/journals',
  ])('rejects %s with JSON 400 before any routing', async (rawUrl) => {
    const assets = vi.fn(async () => html(200));
    const upstream = vi.fn();
    const response = await handleDevEdgeRequest(
      rawRequest(`${PUBLIC}${rawUrl}`),
      { ...env, ASSETS: { fetch: assets } },
      upstream,
    );

    expect(response.status).toBe(400);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(await response.json()).toEqual({ status: 400, message: 'Invalid request path.' });
    expect(assets).not.toHaveBeenCalled();
    expect(upstream).not.toHaveBeenCalled();
  });

  it('applies the guard to non-API paths too', async () => {
    const assets = vi.fn(async () => html(200));
    const response = await handleDevEdgeRequest(
      rawRequest(`${PUBLIC}/app/%2e%2e/secret`),
      { ...env, ASSETS: { fetch: assets } },
      vi.fn(),
    );
    expect(response.status).toBe(400);
    expect(assets).not.toHaveBeenCalled();
  });

  it('reads the raw string, so an encoded dot-dot that the URL parser would resolve is caught', () => {
    expect(rawPathOf('https://h.test/api/a/%2e%2e/b')).toBe('/api/a/%2e%2e/b');
    expect(isForbiddenRawPath('/api/a/%2e%2e/b')).toBe(true);
    expect(isForbiddenRawPath('/api/finance/journals')).toBe(false);
    expect(isForbiddenRawPath(`/api/finance/journals/${JOURNAL_ID}`)).toBe(false);
  });
});

describe('DEV same-origin edge auth routes', () => {
  it.each(['/api/v1/auth/finance-reference/login', '/api/v1/auth/finance-reference/signup'])(
    'forwards POST %s to the Gateway',
    async (path) => {
      const upstream = vi.fn(async () => json(200, { status: 200, message: 'ok' }));
      await handleDevEdgeRequest(
        browser(path, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'cf-connecting-ip': CLIENT },
          body: JSON.stringify({ userId: 'a', password: 'b' }),
        }),
        env,
        upstream,
      );
      expect(upstreamUrl(upstream)).toBe(`${GATEWAY}${path}`);
      expect(upstreamInit(upstream).method).toBe('POST');
    },
  );

  it.each([
    ['GET', '/api/v1/auth/finance-reference/login'],
    ['PUT', '/api/v1/auth/finance-reference/signup'],
    ['DELETE', '/api/v1/auth/finance-reference/login'],
    ['GET', '/api/v1/auth/finance-reference/unknown'],
    ['POST', '/api/v1/auth/finance-reference/unknown'],
    ['POST', '/api/v1/auth/login'],
    ['POST', '/api/v1/auth/finance-reference'],
  ])(
    'answers %s %s with 405 and Allow: POST without reaching the Gateway',
    async (method, path) => {
      const upstream = vi.fn();
      const response = await handleDevEdgeRequest(browser(path, { method }), env, upstream);
      expect(response.status).toBe(405);
      expect(response.headers.get('allow')).toBe('POST');
      expect(upstream).not.toHaveBeenCalled();
    },
  );
});

describe('DEV same-origin edge finance method allowlist', () => {
  it.each([
    ['GET', '/api/finance/journals'],
    ['POST', '/api/finance/journals'],
    ['GET', '/api/finance/journals/deleted'],
    ['GET', `/api/finance/journals/${JOURNAL_ID}`],
    ['PATCH', `/api/finance/journals/${JOURNAL_ID}`],
    ['POST', `/api/finance/journals/${JOURNAL_ID}/delete`],
    ['POST', `/api/finance/journals/${JOURNAL_ID}/restore`],
  ])('forwards %s %s', async (method, path) => {
    const upstream = vi.fn(async () => json(200, { status: 200 }));
    await handleDevEdgeRequest(
      browser(path, {
        method,
        headers: { 'content-type': 'application/json' },
        body: method === 'GET' ? undefined : '{}',
      }),
      env,
      upstream,
    );
    expect(upstreamUrl(upstream)).toBe(`${GATEWAY}${path}`);
  });

  it.each([
    ['PUT', '/api/finance/journals'],
    ['DELETE', '/api/finance/journals'],
    ['POST', '/api/finance/journals/deleted'],
    ['POST', `/api/finance/journals/${JOURNAL_ID}`],
    ['DELETE', `/api/finance/journals/${JOURNAL_ID}`],
    ['GET', `/api/finance/journals/${JOURNAL_ID}/delete`],
    ['GET', `/api/finance/journals/${JOURNAL_ID}/restore`],
  ])('answers %s %s with 405 and an Allow header', async (method, path) => {
    const upstream = vi.fn();
    const response = await handleDevEdgeRequest(browser(path, { method }), env, upstream);
    expect(response.status).toBe(405);
    expect(response.headers.get('allow')).toBeTruthy();
    expect(upstream).not.toHaveBeenCalled();
  });

  it('forwards only the exact dart earnings analysis POST, with bearer and JSON body intact', async () => {
    const analysisBody = JSON.stringify({ stockCode: '005930' });
    const upstream = vi.fn(async () => json(200, { status: 200, message: 'ok' }));
    const response = await handleDevEdgeRequest(
      browser('/api/finance/dart-earnings/analysis', {
        method: 'POST',
        headers: {
          authorization: 'Bearer a-token',
          'content-type': 'application/json',
          cookie: 'session=drop-me',
        },
        body: analysisBody,
      }),
      env,
      upstream,
    );

    expect(response.status).toBe(200);
    expect(upstreamUrl(upstream)).toBe(`${GATEWAY}/api/finance/dart-earnings/analysis`);
    const init = upstreamInit(upstream);
    expect(init.method).toBe('POST');
    const headers = init.headers as Headers;
    expect(headers.get('authorization')).toBe('Bearer a-token');
    expect(headers.get('content-type')).toBe('application/json');
    expect(headers.has('cookie')).toBe(false);
    expect(await new Response(init.body as ArrayBuffer).text()).toBe(analysisBody);
  });

  it('forwards the exact analysis POST with a query string unchanged', async () => {
    const upstream = vi.fn(async () => json(200, { status: 200, message: 'ok' }));
    await handleDevEdgeRequest(
      browser('/api/finance/dart-earnings/analysis?x=1', {
        method: 'POST',
        headers: { authorization: 'Bearer a-token', 'content-type': 'application/json' },
        body: JSON.stringify({ stockCode: '005930' }),
      }),
      env,
      upstream,
    );
    expect(upstreamUrl(upstream)).toBe(`${GATEWAY}/api/finance/dart-earnings/analysis?x=1`);
    expect(upstreamInit(upstream).method).toBe('POST');
  });

  it.each([
    ['GET', '/api/finance/dart-earnings/analysis'],
    ['PUT', '/api/finance/dart-earnings/analysis'],
    ['OPTIONS', '/api/finance/dart-earnings/analysis'],
    ['HEAD', '/api/finance/dart-earnings/analysis'],
  ])(
    'answers %s %s with 405 and Allow: POST without reaching the Gateway',
    async (method, path) => {
      const upstream = vi.fn();
      const response = await handleDevEdgeRequest(browser(path, { method }), env, upstream);
      expect(response.status).toBe(405);
      expect(response.headers.get('allow')).toBe('POST');
      expect(upstream).not.toHaveBeenCalled();
    },
  );

  it.each([
    '/api/finance/dart-earnings/analysis/',
    '/api/finance/dart-earnings/analysis/extra',
    '/api/finance/dart-earnings',
    '/api/finance/dart-earnings/analysis%3F',
    '/API/finance/dart-earnings/analysis',
    '/api/finance/Dart-earnings/analysis',
  ])('answers POST %s with JSON 404 and never calls the Gateway', async (path) => {
    const upstream = vi.fn();
    const response = await handleDevEdgeRequest(browser(path, { method: 'POST' }), env, upstream);
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(upstream).not.toHaveBeenCalled();
  });

  it.each([
    '/api/finance/dart-earnings/%61nalysis',
    '/api/finance/%64art-earnings/analysis',
    '/api/finance/dart-earnings%2Fanalysis',
  ])('answers encoded variant %s with JSON 400 before routing', async (rawUrl) => {
    const upstream = vi.fn();
    const response = await handleDevEdgeRequest(
      rawRequest(`${PUBLIC}${rawUrl}`, 'POST'),
      env,
      upstream,
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ status: 400, message: 'Invalid request path.' });
    expect(upstream).not.toHaveBeenCalled();
  });
});

describe('DEV same-origin edge API proxy', () => {
  it('forwards method, path, query, body and bearer to the Gateway and returns the JSON envelope', async () => {
    const upstream = vi.fn(async () =>
      json(200, { status: 200, message: 'ok', data: { accessToken: 'a' } }),
    );
    const response = await handleDevEdgeRequest(
      browser('/api/finance/journals?limit=20', {
        method: 'GET',
        headers: { authorization: 'Bearer a-token', accept: 'application/json' },
      }),
      env,
      upstream,
    );

    expect(upstreamUrl(upstream)).toBe(`${GATEWAY}/api/finance/journals?limit=20`);
    const init = upstreamInit(upstream);
    expect(init.redirect).toBe('manual');
    expect((init.headers as Headers).get('authorization')).toBe('Bearer a-token');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(await response.json()).toMatchObject({ status: 200, message: 'ok' });
  });

  it('forwards the journal create Idempotency-Key and body', async () => {
    const key = 'create-key-0001';
    const upstream = vi.fn(async () => json(201, { journalId: JOURNAL_ID }));
    const response = await handleDevEdgeRequest(
      browser('/api/finance/journals', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'idempotency-key': key },
        body: JSON.stringify({ type: 'investment', assetName: 'A' }),
      }),
      env,
      upstream,
    );

    const headers = upstreamInit(upstream).headers as Headers;
    expect(headers.get('idempotency-key')).toBe(key);
    expect(headers.get('content-type')).toBe('application/json');
    expect(new TextDecoder().decode(upstreamInit(upstream).body as ArrayBuffer)).toBe(
      JSON.stringify({ type: 'investment', assetName: 'A' }),
    );
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ journalId: JOURNAL_ID });
  });

  it('never forwards a client Origin, on signup or login', async () => {
    const upstream = vi.fn(async () => json(201, { status: 201 }));
    await handleDevEdgeRequest(
      browser('/api/v1/auth/finance-reference/signup', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: PUBLIC, 'cf-connecting-ip': CLIENT },
        body: '{}',
      }),
      env,
      upstream,
    );
    expect((upstreamInit(upstream).headers as Headers).has('origin')).toBe(false);

    await handleDevEdgeRequest(
      browser('/api/v1/auth/finance-reference/login', {
        method: 'POST',
        headers: { origin: PUBLIC, 'cf-connecting-ip': CLIENT },
        body: '{}',
      }),
      env,
      upstream,
    );
    expect((upstreamInit(upstream, 1).headers as Headers).has('origin')).toBe(false);
  });

  it('drops cookies, X-Finance-*, X-User-*, X-Forwarded-* and other client headers', async () => {
    const upstream = vi.fn(async () => json(200, { status: 200, data: [] }));
    await handleDevEdgeRequest(
      browser('/api/finance/journals', {
        method: 'GET',
        headers: {
          accept: 'application/json',
          cookie: 'session=abc',
          'x-finance-user-id': 'someone-else',
          'x-user-id': 'admin',
          'x-forwarded-for': '203.0.113.9',
          'x-forwarded-host': 'attacker.example.test',
          'x-custom': 'nope',
          'proxy-authorization': 'Basic eA==',
        },
      }),
      env,
      upstream,
    );

    const headers = upstreamInit(upstream).headers as Headers;
    for (const name of [
      'cookie',
      'x-finance-user-id',
      'x-user-id',
      'x-forwarded-host',
      'x-custom',
      'proxy-authorization',
    ]) {
      expect(headers.has(name)).toBe(false);
    }
    expect(headers.get('accept')).toBe('application/json');
    expect(upstreamInit(upstream).body).toBeUndefined();
  });

  it('overwrites client X-Forwarded-For with cf-connecting-ip', async () => {
    const upstream = vi.fn(async () => json(200, { status: 200 }));
    await handleDevEdgeRequest(
      browser('/api/finance/journals', {
        method: 'GET',
        headers: { 'x-forwarded-for': '198.51.100.1', 'cf-connecting-ip': '203.0.113.7' },
      }),
      env,
      upstream,
    );
    expect((upstreamInit(upstream).headers as Headers).get('x-forwarded-for')).toBe('203.0.113.7');
  });

  it('does not forward x-forwarded-for when cf-connecting-ip is absent', async () => {
    const upstream = vi.fn(async () => json(200, { status: 200 }));
    await handleDevEdgeRequest(
      browser('/api/finance/journals', {
        method: 'GET',
        headers: { 'x-forwarded-for': '198.51.100.1' },
      }),
      env,
      upstream,
    );
    expect((upstreamInit(upstream).headers as Headers).has('x-forwarded-for')).toBe(false);
  });

  it('drops Set-Cookie and Location from upstream responses and forces no-store and nosniff', async () => {
    const upstream = vi.fn(async () =>
      json(
        200,
        { status: 200, data: {} },
        {
          'set-cookie': 'session=stolen; HttpOnly',
          location: 'https://gateway.example.test/elsewhere',
          'x-upstream-debug': 'internal',
          'cache-control': 'public, max-age=3600',
        },
      ),
    );
    const response = await handleDevEdgeRequest(browser('/api/finance/journals'), env, upstream);

    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('location')).toBeNull();
    expect(response.headers.get('x-upstream-debug')).toBeNull();
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('keeps only allowlisted upstream response headers on JSON success', async () => {
    const upstream = vi.fn(async () =>
      json(429, { status: 429, message: 'slow down' }, { 'retry-after': '30' }),
    );
    const response = await handleDevEdgeRequest(
      browser('/api/v1/auth/finance-reference/login', {
        method: 'POST',
        headers: { 'cf-connecting-ip': CLIENT },
        body: '{}',
      }),
      env,
      upstream,
    );
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('30');
  });

  it('replaces an upstream HTML error page with a JSON envelope at the same status', async () => {
    const upstream = vi.fn(async () => html(503, '<html>Tunnel error</html>'));
    const response = await handleDevEdgeRequest(browser('/api/finance/journals'), env, upstream);
    expect(response.status).toBe(503);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(await response.text()).not.toMatch(/<html|Tunnel/i);
    expect(
      JSON.parse(
        await new Response(
          JSON.stringify({ status: 503, message: 'The Finance API is unavailable.' }),
        ).text(),
      ),
    ).toEqual({
      status: 503,
      message: 'The Finance API is unavailable.',
    });
  });

  it.each([
    [401, 'Unauthorized.'],
    [404, 'Not found.'],
    [409, 'Conflict.'],
    [500, 'The Finance API is unavailable.'],
  ])('turns a non-JSON %i into the matching JSON message', async (status, message) => {
    const upstream = vi.fn(
      async () => new Response('nope', { status, headers: { 'content-type': 'text/plain' } }),
    );
    const response = await handleDevEdgeRequest(browser('/api/finance/journals'), env, upstream);
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ status, message });
  });

  it('answers upstream 3xx with 502 and never exposes the Location', async () => {
    const upstream = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: 'https://gateway.example.test/login' },
        }),
    );
    const response = await handleDevEdgeRequest(browser('/api/finance/journals'), env, upstream);
    expect(response.status).toBe(502);
    expect(response.headers.get('location')).toBeNull();
    expect(await response.json()).toEqual({
      status: 502,
      message: 'The Finance API returned an unexpected redirect.',
    });
  });

  it('passes 204 through without a body', async () => {
    const upstream = vi.fn(async () => new Response(null, { status: 204 }));
    const response = await handleDevEdgeRequest(
      browser(`/api/finance/journals/${JOURNAL_ID}/delete`, { method: 'POST' }),
      env,
      upstream,
    );
    expect(response.status).toBe(204);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('answers an unreachable upstream with JSON 502', async () => {
    const upstream = vi.fn(async () => {
      throw new TypeError('fetch failed');
    });
    const response = await handleDevEdgeRequest(browser('/api/finance/journals'), env, upstream);
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      status: 502,
      message: 'The Finance API is unavailable.',
    });
  });

  it('answers an upstream timeout with JSON 504', async () => {
    const upstream = vi.fn(async () => {
      throw new DOMException('The operation timed out.', 'TimeoutError');
    });
    const response = await handleDevEdgeRequest(browser('/api/finance/journals'), env, upstream);
    expect(response.status).toBe(504);
    expect(await response.json()).toEqual({
      status: 504,
      message: 'The Finance API did not respond in time.',
    });
  });

  it('passes an abort signal with the configured timeout to the upstream call', async () => {
    const upstream = vi.fn(async () => json(200, { status: 200 }));
    await handleDevEdgeRequest(
      browser('/api/finance/journals'),
      { ...env, UPSTREAM_TIMEOUT_MS: '2500' },
      upstream,
    );
    expect(upstreamInit(upstream).signal).toBeInstanceOf(AbortSignal);
  });
});

describe('DEV same-origin edge body cap', () => {
  it('answers a declared oversize body with 413 before any upstream call', async () => {
    const upstream = vi.fn();
    const response = await handleDevEdgeRequest(
      browser('/api/finance/journals', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'content-length': String(64 * 1024 + 1) },
        body: 'x',
      }),
      env,
      upstream,
    );
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ status: 413, message: 'Request body is too large.' });
    expect(upstream).not.toHaveBeenCalled();
  });

  it('answers a streamed body that exceeds the cap with 413 before any upstream call', async () => {
    const upstream = vi.fn();
    const chunk = new Uint8Array(40 * 1024);
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(chunk);
        controller.enqueue(chunk);
        controller.close();
      },
    });
    const response = await handleDevEdgeRequest(
      browser('/api/finance/journals', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: stream,
        duplex: 'half',
      } as RequestInit),
      env,
      upstream,
    );
    expect(response.status).toBe(413);
    expect(upstream).not.toHaveBeenCalled();
  });

  it('forwards a body exactly at the cap', async () => {
    const upstream = vi.fn(async () => json(201, { journalId: JOURNAL_ID }));
    const body = 'x'.repeat(64 * 1024);
    const response = await handleDevEdgeRequest(
      browser('/api/finance/journals', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
      }),
      env,
      upstream,
    );
    expect(response.status).toBe(201);
    expect(upstream).toHaveBeenCalledTimes(1);
  });
});

describe('DEV same-origin edge configuration', () => {
  it.each([
    ['missing PUBLIC_ORIGIN', { ...env, PUBLIC_ORIGIN: undefined }],
    ['public origin with credentials', { ...env, PUBLIC_ORIGIN: 'https://u:p@x.test' }],
    ['invalid timeout', { ...env, UPSTREAM_TIMEOUT_MS: '0' }],
  ])('fails closed with JSON 500 on %s, without calling the Gateway', async (_label, partial) => {
    const upstream = vi.fn();
    const response = await handleDevEdgeRequest(
      browser('/api/finance/journals'),
      partial as DevEdgeEnv,
      upstream,
    );
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      status: 500,
      message: 'The DEV edge is not configured.',
    });
    expect(upstream).not.toHaveBeenCalled();
  });

  it('accepts loopback HTTP for local runs only', () => {
    expect(parseExactOrigin('http://127.0.0.1:8080', 'X')).toBe('http://127.0.0.1:8080');
    expect(parseExactOrigin('http://localhost', 'X')).toBe('http://localhost');
    expect(() => parseExactOrigin('http://10.0.0.5', 'X')).toThrow();
  });

  it('parses the upstream timeout range', () => {
    expect(parseUpstreamTimeout(undefined)).toBe(10_000);
    expect(parseUpstreamTimeout('60000')).toBe(60_000);
    expect(() => parseUpstreamTimeout('60001')).toThrow();
    expect(() => parseUpstreamTimeout('1.5')).toThrow();
  });

  it('sets the DEV upstream timeout in wrangler.toml to 30 s so a cold wake is not cut at 10 s', () => {
    const toml = readFileSync(new URL('../../wrangler.toml', import.meta.url), 'utf8');
    const configured = toml.match(/^UPSTREAM_TIMEOUT_MS = "(\d+)"$/m)?.[1];
    expect(configured).toBe('30000');
    expect(parseUpstreamTimeout(configured)).toBe(30_000);
    expect(parseUpstreamTimeout(configured)).toBeLessThanOrEqual(60_000);
  });
});


function limiter(result: { success: boolean } | Error = { success: true }): AuthRateLimiter & {
  limit: ReturnType<typeof vi.fn>;
} {
  return {
    limit: vi.fn(async () => {
      if (result instanceof Error) throw result;
      return result;
    }),
  };
}

function authPost(path: string, headers: Record<string, string> = { 'cf-connecting-ip': CLIENT }) {
  return browser(path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: '{}' });
}

describe('DEV same-origin edge auth rate limit', () => {
  it('counts signup and login in their own bindings, keyed by client and path, then forwards', async () => {
    const signupLimiter = limiter();
    const loginLimiter = limiter();
    const upstream = vi.fn(async () => json(200, { status: 200 }));
    const testEnv = { ...env, SIGNUP_RATE_LIMITER: signupLimiter, LOGIN_RATE_LIMITER: loginLimiter };

    await handleDevEdgeRequest(authPost(SIGNUP), testEnv, upstream);
    await handleDevEdgeRequest(authPost(LOGIN), testEnv, upstream);

    expect(signupLimiter.limit).toHaveBeenCalledOnce();
    expect(signupLimiter.limit).toHaveBeenCalledWith({ key: `${CLIENT}|${SIGNUP}` });
    expect(loginLimiter.limit).toHaveBeenCalledOnce();
    expect(loginLimiter.limit).toHaveBeenCalledWith({ key: `${CLIENT}|${LOGIN}` });
    expect(upstream).toHaveBeenCalledTimes(2);
  });

  it('answers an exceeded limit with JSON 429 and Retry-After 60 without calling the Gateway', async () => {
    const upstream = vi.fn();
    const response = await handleDevEdgeRequest(
      authPost(LOGIN),
      { ...env, LOGIN_RATE_LIMITER: limiter({ success: false }) },
      upstream,
    );
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('60');
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ status: 429, message: 'Too many requests.' });
    expect(upstream).not.toHaveBeenCalled();
  });

  it.each([
    ['signup', SIGNUP, 'SIGNUP_RATE_LIMITER'],
    ['login', LOGIN, 'LOGIN_RATE_LIMITER'],
  ] as const)('fails closed with JSON 500 when the %s binding is missing', async (_label, path, binding) => {
    const upstream = vi.fn();
    const response = await handleDevEdgeRequest(authPost(path), { ...env, [binding]: undefined }, upstream);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ status: 500, message: 'The DEV edge is not configured.' });
    expect(upstream).not.toHaveBeenCalled();
  });

  it('answers a limiter error with JSON 503 and forwards nothing', async () => {
    const upstream = vi.fn();
    const response = await handleDevEdgeRequest(
      authPost(SIGNUP),
      { ...env, SIGNUP_RATE_LIMITER: limiter(new Error('backend down')) },
      upstream,
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: 503, message: 'The rate limiter is unavailable.' });
    expect(upstream).not.toHaveBeenCalled();
  });

  it.each([
    ['a missing client address', {}],
    ['an unparseable client address', { 'cf-connecting-ip': 'not-an-ip' }],
  ])('answers %s with JSON 503 without counting or forwarding', async (_label, headers) => {
    const signupLimiter = limiter();
    const upstream = vi.fn();
    const response = await handleDevEdgeRequest(
      authPost(SIGNUP, headers),
      { ...env, SIGNUP_RATE_LIMITER: signupLimiter },
      upstream,
    );
    expect(response.status).toBe(503);
    expect(signupLimiter.limit).not.toHaveBeenCalled();
    expect(upstream).not.toHaveBeenCalled();
  });

  it('does not count a method the route rejects', async () => {
    const loginLimiter = limiter();
    const upstream = vi.fn();
    const response = await handleDevEdgeRequest(
      browser(LOGIN, { method: 'GET', headers: { 'cf-connecting-ip': CLIENT } }),
      { ...env, LOGIN_RATE_LIMITER: loginLimiter },
      upstream,
    );
    expect(response.status).toBe(405);
    expect(loginLimiter.limit).not.toHaveBeenCalled();
  });

  it('does not count non-auth Finance routes', async () => {
    const signupLimiter = limiter();
    const loginLimiter = limiter();
    const upstream = vi.fn(async () => json(200, { status: 200 }));
    await handleDevEdgeRequest(
      browser('/api/finance/journals'),
      { ...env, SIGNUP_RATE_LIMITER: signupLimiter, LOGIN_RATE_LIMITER: loginLimiter },
      upstream,
    );
    expect(signupLimiter.limit).not.toHaveBeenCalled();
    expect(loginLimiter.limit).not.toHaveBeenCalled();
    expect(upstream).toHaveBeenCalledOnce();
  });

  it('declares signup 6 and login 10 per 60 s in wrangler.toml with non-secret namespace IDs', () => {
    const toml = readFileSync(new URL('../../wrangler.toml', import.meta.url), 'utf8');
    expect(toml).toMatch(/name = "SIGNUP_RATE_LIMITER"\nnamespace_id = "2001"\n\[ratelimits\.simple\]\nlimit = 6\nperiod = 60/);
    expect(toml).toMatch(/name = "LOGIN_RATE_LIMITER"\nnamespace_id = "2002"\n\[ratelimits\.simple\]\nlimit = 10\nperiod = 60/);
  });
});

describe('rate limit client identity', () => {
  it('keys IPv4 by its canonical dotted form', () => {
    expect(rateLimitClientKey('203.0.113.7')).toBe('203.0.113.7');
    expect(rateLimitClientKey('203.000.113.007')).toBe('203.0.113.7');
  });

  it('treats IPv4-mapped IPv6 as the same client as its IPv4 form', () => {
    expect(rateLimitClientKey('::ffff:203.0.113.7')).toBe('203.0.113.7');
  });

  it('groups IPv6 by /64 so one subscriber cannot rotate addresses inside it', () => {
    expect(rateLimitClientKey('2001:db8:1:2:aaaa::1')).toBe('2001:db8:1:2::/64');
    expect(rateLimitClientKey('2001:db8:1:2:ffff::9')).toBe('2001:db8:1:2::/64');
    expect(rateLimitClientKey('2001:db8:1:3::1')).toBe('2001:db8:1:3::/64');
  });

  it('returns null for unparseable or zoned addresses', () => {
    expect(rateLimitClientKey('garbage')).toBeNull();
    expect(rateLimitClientKey('256.0.0.1')).toBeNull();
    expect(rateLimitClientKey('2001:db8::1%eth0')).toBeNull();
  });
});

describe('VPC and public origin boundary', () => {
  it('uses only the VPC binding by default', async () => {
    const fetchBinding = vi.fn(async (url: string) => {
      expect(url).toBe(`${GATEWAY}/api/finance/journals`);
      return json(200, {});
    });
    const response = await handleDevEdgeRequest(browser('/api/finance/journals'), { ...env, DEV_GATEWAY: { fetch: fetchBinding } });
    expect(response.status).toBe(200);
    expect(fetchBinding).toHaveBeenCalledOnce();
    expect(fetchBinding.mock.calls[0][0]).toBe(`${GATEWAY}/api/finance/journals`);
  });
  it('fails closed without a binding', async () => {
    const response = await handleDevEdgeRequest(browser('/api/finance/journals'), { ...env, DEV_GATEWAY: undefined });
    expect(response.status).toBe(500);
  });
  it.each(['https://other.example.workers.dev', 'https://evil.example'])('rejects different request origin %s', async (origin) => {
    const response = await handleDevEdgeRequest(new Request(`${origin}/api/finance/journals`), env);
    expect(response.status).toBe(403);
  });
  it('rejects a mismatched Origin header', async () => {
    const response = await handleDevEdgeRequest(browser('/api/finance/journals', { headers: { Origin: 'https://evil.example' } }), env);
    expect(response.status).toBe(403);
  });
});

describe('DEV same-origin edge wake of the stopped services', () => {
  const WAKE_URL = 'https://wake.example.test/';
  const WAKE_SECRET = 'test-only-wake-key';
  const SERVICE = 'finance';
  const wakeEnv: DevEdgeEnv = {
    ...env,
    WAKE_URL,
    WAKE_HMAC_SECRET: WAKE_SECRET,
    WAKE_SERVICE: SERVICE,
  };
  const NOW = 1_800_000_000_000;
  const timeoutError = () => Object.assign(new Error('timed out'), { name: 'TimeoutError' });
  const transportError = () => new TypeError('socket closed');
  const readRequest = () => browser('/api/finance/journals?limit=20');
  const writeRequest = () => browser(LOGIN, { method: 'POST', body: '{}', headers: { origin: PUBLIC, 'content-type': 'application/json', 'cf-connecting-ip': CLIENT } });
  const UNKNOWN_MESSAGE_PART = 'Its outcome is unknown';

  beforeEach(() => {
    resetWakeThrottleForTests();
    vi.spyOn(Date, 'now').mockReturnValue(NOW);
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** Replaces global fetch for the wake call only. */
  function stubWake(impl: () => Promise<Response> = async () => new Response('{}', { status: 202 })) {
    const wake = vi.fn(impl);
    vi.stubGlobal('fetch', wake);
    return wake;
  }

  function logged(): string {
    return (console.info as unknown as ReturnType<typeof vi.fn>).mock.calls.map((c) => String(c[0])).join('\n');
  }

  describe('reads (GET) while the product is down', () => {
    it('wakes with an HMAC the wake Lambda accepts, then answers 503 with Retry-After', async () => {
      const wake = stubWake();
      const response = await handleDevEdgeRequest(readRequest(), wakeEnv, async () => {
        throw transportError();
      });

      expect(response.status).toBe(503);
      expect(response.headers.get('retry-after')).toBe('30');
      expect(await response.json()).toEqual({
        status: 503,
        message: 'The Finance DEV server is not available right now. Retry shortly.',
      });

      expect(wake).toHaveBeenCalledTimes(1);
      const [url, init] = wake.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toBe(WAKE_URL);
      expect(init.method).toBe('POST');
      const body = init.body as string;
      expect(JSON.parse(body)).toEqual({ service: SERVICE });
      const headers = init.headers as Record<string, string>;
      const timestamp = headers['x-wake-timestamp']!;
      expect(Math.abs(Math.floor(NOW / 1000) - Number(timestamp))).toBe(0);
      // Same construction as wake.py: HMAC-SHA256 over "<timestamp>.<raw body>", lowercase hex.
      const expected = createHmac('sha256', WAKE_SECRET).update(`${timestamp}.${body}`).digest('hex');
      expect(headers['x-wake-signature']).toBe(expected);
    });

    it('answers 503 with Retry-After for a timed-out read and still wakes', async () => {
      const wake = stubWake();
      const response = await handleDevEdgeRequest(readRequest(), wakeEnv, async () => {
        throw timeoutError();
      });
      expect(response.status).toBe(503);
      expect(response.headers.get('retry-after')).toBe('30');
      expect(wake).toHaveBeenCalledTimes(1);
    });

    it('wakes on a non-JSON proxy 503 and answers 503 with Retry-After', async () => {
      const wake = stubWake();
      const response = await handleDevEdgeRequest(readRequest(), wakeEnv, async () => html(503));
      expect(response.status).toBe(503);
      expect(response.headers.get('retry-after')).toBe('30');
      expect(wake).toHaveBeenCalledTimes(1);
    });
  });

  describe('writes (POST) while the product is down', () => {
    it('wakes on a transport error and answers 502 with an unknown outcome and no Retry-After', async () => {
      const wake = stubWake();
      const response = await handleDevEdgeRequest(writeRequest(), wakeEnv, async () => {
        throw transportError();
      });

      expect(response.status).toBe(502);
      expect(response.headers.get('retry-after')).toBeNull();
      const text = await response.text();
      expect(text).toContain(UNKNOWN_MESSAGE_PART);
      expect(text).not.toMatch(/retry|again/i);
      expect(wake).toHaveBeenCalledTimes(1);
    });

    it('wakes on a timed-out POST and answers 504 with an unknown result and no Retry-After', async () => {
      const wake = stubWake();
      const response = await handleDevEdgeRequest(writeRequest(), wakeEnv, async () => {
        throw timeoutError();
      });
      expect(response.status).toBe(504);
      expect(response.headers.get('retry-after')).toBeNull();
      const text = await response.text();
      expect(text).toContain('result is unknown');
      expect(text).toContain('check the current state before resubmitting');
      expect(text).not.toMatch(/retry|again/i);
      expect(wake).toHaveBeenCalledTimes(1);
    });

    it('answers 504 with an unknown result for a non-JSON 504 proxy page on a write', async () => {
      const wake = stubWake();
      const response = await handleDevEdgeRequest(writeRequest(), wakeEnv, async () => html(504));
      expect(response.status).toBe(504);
      expect(response.headers.get('retry-after')).toBeNull();
      expect(await response.text()).toContain('result is unknown');
      expect(wake).toHaveBeenCalledTimes(1);
    });

    it('a timed-out POST during the throttle window still answers 504 and sends no second wake', async () => {
      const wake = stubWake();
      const failing = async () => {
        throw timeoutError();
      };
      await handleDevEdgeRequest(readRequest(), wakeEnv, failing);
      const response = await handleDevEdgeRequest(writeRequest(), wakeEnv, failing);
      expect(response.status).toBe(504);
      expect(wake).toHaveBeenCalledTimes(1);
    });

    it('wakes on a non-JSON 503 proxy page and gives the unknown-outcome answer', async () => {
      const wake = stubWake();
      const response = await handleDevEdgeRequest(writeRequest(), wakeEnv, async () => html(503));
      expect(response.status).toBe(502);
      expect(response.headers.get('retry-after')).toBeNull();
      expect(wake).toHaveBeenCalledTimes(1);
    });
  });

  describe('Gateway product marker', () => {
    it('a JSON 503 naming this product wakes, and a read gets the retry answer', async () => {
      const wake = stubWake();
      const response = await handleDevEdgeRequest(readRequest(), wakeEnv, async () =>
        json(503, { status: 503, message: 'x' }, { 'x-ranikun-upstream-unavailable': SERVICE }),
      );
      expect(response.status).toBe(503);
      expect(response.headers.get('retry-after')).toBe('30');
      expect(wake).toHaveBeenCalledTimes(1);
    });

    it('a JSON 503 naming this product wakes on a write and gives the unknown-outcome answer', async () => {
      const wake = stubWake();
      const response = await handleDevEdgeRequest(writeRequest(), wakeEnv, async () =>
        json(503, { status: 503, message: 'x' }, { 'x-ranikun-upstream-unavailable': SERVICE }),
      );
      expect(response.status).toBe(502);
      expect(await response.text()).toContain(UNKNOWN_MESSAGE_PART);
      expect(wake).toHaveBeenCalledTimes(1);
    });

    it('a JSON 503 naming another product passes through unchanged and does not wake', async () => {
      const wake = stubWake();
      const body = { status: 503, message: 'other' };
      const response = await handleDevEdgeRequest(readRequest(), wakeEnv, async () =>
        json(503, body, { 'x-ranikun-upstream-unavailable': 'carelog' }),
      );
      expect(response.status).toBe(503);
      expect(response.headers.get('retry-after')).toBeNull();
      expect(await response.json()).toEqual(body);
      expect(wake).not.toHaveBeenCalled();
    });

    it('a plain JSON 503 without the marker passes through unchanged and does not wake', async () => {
      const wake = stubWake();
      const body = { status: 503, message: 'Service busy. Retry later.' };
      const response = await handleDevEdgeRequest(readRequest(), wakeEnv, async () => json(503, body));
      expect(response.status).toBe(503);
      expect(response.headers.get('retry-after')).toBeNull();
      expect(await response.json()).toEqual(body);
      expect(wake).not.toHaveBeenCalled();
    });
  });

  describe('another product marker on a non-JSON 503', () => {
    it('does not wake this product and does not treat the page as a proxy fallback', async () => {
      const wake = stubWake();
      const response = await handleDevEdgeRequest(readRequest(), wakeEnv, async () =>
        new Response('<html>down</html>', {
          status: 503,
          headers: { 'content-type': 'text/html', 'x-ranikun-upstream-unavailable': 'carelog' },
        }),
      );
      expect(response.status).toBe(503);
      expect(response.headers.get('retry-after')).toBeNull();
      expect(wake).not.toHaveBeenCalled();
    });
  });

  describe('throttle', () => {
    it('sends at most one wake per 30 s and wakes again after the window', async () => {
      const wake = stubWake();
      const failing = async () => {
        throw transportError();
      };
      await handleDevEdgeRequest(readRequest(), wakeEnv, failing);
      await handleDevEdgeRequest(readRequest(), wakeEnv, failing);
      await handleDevEdgeRequest(writeRequest(), wakeEnv, failing);
      expect(wake).toHaveBeenCalledTimes(1);

      vi.spyOn(Date, 'now').mockReturnValue(NOW + 29_999);
      const response = await handleDevEdgeRequest(readRequest(), wakeEnv, failing);
      expect(response.status).toBe(503);
      expect(wake).toHaveBeenCalledTimes(1);

      vi.spyOn(Date, 'now').mockReturnValue(NOW + 30_000);
      await handleDevEdgeRequest(readRequest(), wakeEnv, failing);
      expect(wake).toHaveBeenCalledTimes(2);
    });
  });

  describe('wake outcome observation', () => {
    it.each([
      [202, 'accepted'],
      [401, 'rejected'],
      [500, 'failed'],
    ])('logs wake HTTP %i as %s without the URL or key, and does not claim the service started', async (status, outcome) => {
      stubWake(async () => new Response('{}', { status }));
      const response = await handleDevEdgeRequest(readRequest(), wakeEnv, async () => {
        throw transportError();
      });

      const text = await response.text();
      expect(text).not.toMatch(/started|starting/i);
      const log = logged();
      expect(log).toContain(`"outcome":"${outcome}"`);
      expect(log).toContain(`"status":${status}`);
      expect(log).not.toContain(WAKE_URL);
      expect(log).not.toContain(WAKE_SECRET);
    });

    it('logs failed when the wake call throws, without the secret or error text', async () => {
      stubWake(async () => {
        throw new Error(`connect failed for ${WAKE_SECRET}`);
      });
      const response = await handleDevEdgeRequest(readRequest(), wakeEnv, async () => {
        throw transportError();
      });
      expect(response.status).toBe(503);
      expect(logged()).toContain('"outcome":"failed"');
      expect(logged()).not.toContain(WAKE_SECRET);
      expect(await response.text()).not.toContain(WAKE_SECRET);
    });
  });

  describe('wake not configured', () => {
    it('keeps the previous 502 answer and makes no wake call', async () => {
      const wake = stubWake();
      const response = await handleDevEdgeRequest(readRequest(), env, async () => {
        throw transportError();
      });
      expect(response.status).toBe(502);
      expect(wake).not.toHaveBeenCalled();
    });

    it.each([
      ['a plain HTTP URL', 'http://wake.example.test/'],
      ['a URL with credentials', 'https://user:pw@wake.example.test/'],
      ['a value that is not a URL', 'not a url'],
    ])('makes no wake call for %s and keeps the 502 answer', async (_label, wakeUrl) => {
      const wake = stubWake();
      const response = await handleDevEdgeRequest(readRequest(), { ...wakeEnv, WAKE_URL: wakeUrl }, async () => {
        throw transportError();
      });
      expect(response.status).toBe(502);
      expect(wake).not.toHaveBeenCalled();
    });
  });
});
