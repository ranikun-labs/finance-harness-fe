import { describe, expect, it, vi } from 'vitest';

import {
  FINANCE_DART_EARNINGS_ANALYSIS_PATH,
  FINANCE_JOURNALS_PATH,
} from '@/features/finance-api/financeApiBase';
import {
  createFinanceReferenceJournalFetch,
  FinanceReferenceAuthError,
  FinanceReferenceAuthSession,
  FinanceReferenceLoginPort,
  type FinanceReferenceFetch,
  type FinanceReferenceSession,
} from '@/features/auth/financeReferenceAuth';

function loginResponse(
  status = 200,
  data: unknown = {
    accessToken: 'fixture-access-token',
    tokenType: 'Bearer',
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
  },
) {
  return new Response(JSON.stringify({ status: 200, message: 'ok', data }), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

describe('Finance reference auth', () => {
  it('uses the exact access-only login request and rejects token-pair fields', async () => {
    const fetchMock = vi.fn<FinanceReferenceFetch>();
    fetchMock.mockResolvedValueOnce(loginResponse());
    const port = new FinanceReferenceLoginPort(fetchMock);
    await expect(
      port.login({ userId: 'selected-fixture', password: 'fixture-password' }),
    ).resolves.toMatchObject({
      accessToken: 'fixture-access-token',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [input, init] = fetchMock.mock.calls[0] ?? [];
    expect(input).toBe('/api/v1/auth/finance-reference/login');
    expect(init?.method).toBe('POST');
    expect(init?.credentials).toBe('omit');
    expect(init?.cache).toBe('no-store');
    expect(JSON.parse(String(init?.body))).toEqual({
      userId: 'selected-fixture',
      password: 'fixture-password',
    });
    expect(new Headers(init?.headers).has('Authorization')).toBe(false);

    fetchMock.mockResolvedValueOnce(
      loginResponse(200, {
        accessToken: 'fixture-access-token',
        tokenType: 'Bearer',
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
        refreshToken: 'must-not-be-consumed',
      }),
    );
    await expect(
      port.login({ userId: 'selected-fixture', password: 'fixture-password' }),
    ).rejects.toMatchObject({
      code: 'invalid_response',
    });
  });

  it.each([
    [429, 'unavailable'],
    [503, 'unavailable'],
    [401, 'unauthorized'],
  ] as const)('maps login HTTP %i to %s', async (status, code) => {
    const fetchMock = vi
      .fn<FinanceReferenceFetch>()
      .mockResolvedValue(new Response('', { status }));
    const port = new FinanceReferenceLoginPort(fetchMock);

    await expect(port.login({ userId: 'u@example.test', password: 'pw' })).rejects.toMatchObject({
      code,
    });
  });

  it('rejects passwords over the contract byte limit before sending credentials', async () => {
    const fetchMock = vi.fn<FinanceReferenceFetch>();
    const port = new FinanceReferenceLoginPort(fetchMock);

    await expect(
      port.login({ userId: 'selected-fixture', password: 'p'.repeat(73) }),
    ).rejects.toMatchObject({ code: 'invalid_request' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('attaches only the current memory bearer and preserves Journal input; a 401 clears that epoch', async () => {
    const fetchMock = vi.fn<FinanceReferenceFetch>();
    fetchMock.mockResolvedValueOnce(loginResponse());
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }));
    const auth = new FinanceReferenceAuthSession(true, fetchMock);
    await auth.login({ userId: 'selected-fixture', password: 'fixture-password' });

    const controller = new AbortController();
    const response = await auth.fetch('/finance/journals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'same-key' },
      body: '{"entry":"preserved"}',
      signal: controller.signal,
    });
    expect(response.status).toBe(401);
    expect(auth.getSnapshot().state).toBe('guest');
    const [, request] = fetchMock.mock.calls[1] ?? [];
    const headers = new Headers(request?.headers);
    expect(headers.get('Authorization')).toBe('Bearer fixture-access-token');
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(headers.get('Idempotency-Key')).toBe('same-key');
    expect(request?.body).toBe('{"entry":"preserved"}');
    expect(request?.signal).toBe(controller.signal);
    expect(request?.credentials).toBe('omit');
    auth.dispose();
  });

  it('authorizes only exact retrospective collection and detail methods using the active reference session', async () => {
    const fetchMock = vi.fn<FinanceReferenceFetch>();
    fetchMock.mockResolvedValueOnce(loginResponse());
    fetchMock.mockResolvedValue(new Response('{}', { status: 200 }));
    const auth = new FinanceReferenceAuthSession(true, fetchMock);
    await auth.login({ userId: 'selected-fixture', password: 'fixture-password' });
    const id = '550e8400-e29b-41d4-a716-446655440000';
    const path = `/finance/journals/${id}/retrospectives`;
    await auth.fetch(path);
    await auth.fetch(path, {
      method: 'POST',
      headers: { 'Idempotency-Key': 'same-key' },
      body: '{}',
    });
    await auth.fetch(`${path}/${id}`);
    expect(new Headers(fetchMock.mock.calls[2][1]?.headers).get('Authorization')).toBe(
      'Bearer fixture-access-token',
    );
    expect(new Headers(fetchMock.mock.calls[2][1]?.headers).get('Idempotency-Key')).toBe(
      'same-key',
    );
    await expect(auth.fetch(path, { method: 'DELETE' })).rejects.toMatchObject({
      code: 'external_request',
    });
    await expect(auth.fetch(`${path}/${id.toUpperCase()}`)).rejects.toMatchObject({
      code: 'external_request',
    });
    expect(fetchMock).toHaveBeenCalledTimes(4);
    auth.dispose();
  });

  it('blocks external and guest Journal requests without sending them', async () => {
    const fetchMock = vi.fn<FinanceReferenceFetch>();
    fetchMock.mockResolvedValueOnce(loginResponse());
    const auth = new FinanceReferenceAuthSession(true, fetchMock);
    await auth.login({ userId: 'selected-fixture', password: 'fixture-password' });
    await expect(auth.fetch('https://outside.invalid/finance/journals')).rejects.toBeInstanceOf(
      FinanceReferenceAuthError,
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    auth.localLogout();
    await expect(auth.fetch('/finance/journals?limit=20')).rejects.toMatchObject({
      code: 'unauthenticated',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    auth.dispose();
  });

  it.each([200, 401])(
    'discards an old Journal response after a new login (status %s)',
    async (status) => {
      let resolveOldRequest!: (response: Response) => void;
      const fetchMock = vi.fn<FinanceReferenceFetch>();
      fetchMock.mockResolvedValueOnce(
        loginResponse(200, {
          accessToken: 'account-a-token',
          tokenType: 'Bearer',
          expiresAt: new Date(Date.now() + 60_000).toISOString(),
        }),
      );
      fetchMock.mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            resolveOldRequest = resolve;
          }),
      );
      fetchMock.mockResolvedValueOnce(
        loginResponse(200, {
          accessToken: 'account-b-token',
          tokenType: 'Bearer',
          expiresAt: new Date(Date.now() + 60_000).toISOString(),
        }),
      );

      const auth = new FinanceReferenceAuthSession(true, fetchMock);
      await auth.login({ userId: 'account-a', password: 'fixture-password' });
      const oldRequest = auth.fetch('/finance/journals');
      const switchAccount = auth.login({ userId: 'account-b', password: 'fixture-password' });
      expect(auth.getSnapshot().state).toBe('guest');
      await switchAccount;

      resolveOldRequest(
        new Response(status === 200 ? JSON.stringify({ data: { items: ['account-a'] } }) : null, {
          status,
        }),
      );
      await expect(oldRequest).rejects.toMatchObject({ code: 'stale_attempt' });
      expect(auth.getSnapshot()).toMatchObject({
        state: 'authenticated',
        session: { accessToken: 'account-b-token' },
      });
      auth.dispose();
    },
  );

  it.each(['local logout', 'disposal', 'request abort'] as const)(
    'does not install a login response that completes after %s',
    async (boundary) => {
      let resolveLogin!: (response: Response) => void;
      const fetchMock = vi.fn<FinanceReferenceFetch>();
      fetchMock.mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            resolveLogin = resolve;
          }),
      );
      const auth = new FinanceReferenceAuthSession(true, fetchMock);
      const controller = new AbortController();
      const pendingLogin = auth.login(
        { userId: 'account-a', password: 'fixture-password' },
        boundary === 'request abort' ? controller.signal : undefined,
      );
      if (boundary === 'local logout') auth.localLogout();
      else if (boundary === 'disposal') auth.dispose();
      else controller.abort();
      resolveLogin(loginResponse());

      await expect(pendingLogin).rejects.toMatchObject({ code: 'stale_attempt' });
      expect(auth.getSnapshot()).toMatchObject({ state: 'guest', session: null });
      if (boundary !== 'disposal') auth.dispose();
    },
  );

  it('does not restore the previous account after a failed account switch', async () => {
    const fetchMock = vi.fn<FinanceReferenceFetch>();
    fetchMock.mockResolvedValueOnce(loginResponse());
    fetchMock.mockResolvedValueOnce(loginResponse(401));
    const auth = new FinanceReferenceAuthSession(true, fetchMock);

    await auth.login({ userId: 'account-a', password: 'fixture-password' });
    await expect(
      auth.login({ userId: 'account-b', password: 'wrong-password' }),
    ).rejects.toMatchObject({ code: 'unauthorized' });

    expect(auth.getSnapshot()).toMatchObject({ state: 'guest', session: null });
    auth.dispose();
  });
});

describe('실적 질의 인증 fetch (POST 정확 경로만 Bearer)', () => {
  const session: FinanceReferenceSession = {
    accessToken: 'fixture-access-token',
    expiresAt: Date.now() + 60_000,
    epoch: 1,
  };

  function authFetch(
    base: FinanceReferenceFetch,
    current: FinanceReferenceSession | null = session,
    onUnauthorized = vi.fn(),
  ) {
    return createFinanceReferenceJournalFetch(base, () => current, onUnauthorized);
  }

  const ok = () => new Response('{}', { status: 200 });

  it('정확한 POST 경로에는 Bearer를 붙이고 쿠키는 보내지 않는다', async () => {
    const base = vi.fn<FinanceReferenceFetch>(async () => ok());
    await authFetch(base)(FINANCE_DART_EARNINGS_ANALYSIS_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    const [, init] = base.mock.calls[0] ?? [];
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer fixture-access-token');
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json');
    expect(init?.credentials).toBe('omit');
  });

  it.each([
    ['GET 메서드', FINANCE_DART_EARNINGS_ANALYSIS_PATH, { method: 'GET' }],
    ['메서드 생략(GET 기본)', FINANCE_DART_EARNINGS_ANALYSIS_PATH, undefined],
    ['뒤 슬래시가 붙은 경로', `${FINANCE_DART_EARNINGS_ANALYSIS_PATH}/`, { method: 'POST' }],
    ['하위 경로', `${FINANCE_DART_EARNINGS_ANALYSIS_PATH}/extra`, { method: 'POST' }],
    ['대문자 변형 경로', FINANCE_DART_EARNINGS_ANALYSIS_PATH.toUpperCase(), { method: 'POST' }],
    ['접두사만 같은 경로', `${FINANCE_DART_EARNINGS_ANALYSIS_PATH}-x`, { method: 'POST' }],
  ])('%s에는 Bearer를 붙이지 않는다', async (_label, path, init) => {
    const base = vi.fn<FinanceReferenceFetch>(async () => ok());
    await authFetch(base)(path, init);
    const [, passedInit] = base.mock.calls[0] ?? [];
    expect(new Headers(passedInit?.headers).has('Authorization')).toBe(false);
    expect(passedInit?.credentials).toBe('omit');
  });

  it('쿼리가 붙은 정확한 경로 POST도 일지 경로와 같은 규칙으로 Bearer를 붙인다', async () => {
    // 일지 쪽 규칙은 pathname만 본다(쿼리 무시). 실적 질의만 쿼리를 막으면 두 규칙이 갈라지므로 같이 고정한다.
    const base = vi.fn<FinanceReferenceFetch>(async () => ok());
    await authFetch(base)(`${FINANCE_DART_EARNINGS_ANALYSIS_PATH}?x=1`, { method: 'POST' });
    const [, init] = base.mock.calls[0] ?? [];
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer fixture-access-token');
  });

  it('쿼리가 붙은 일지 목록 요청도 같은 규칙으로 Bearer를 붙인다', async () => {
    const base = vi.fn<FinanceReferenceFetch>(async () => ok());
    await authFetch(base)(`${FINANCE_JOURNALS_PATH}?limit=20`);
    const [, init] = base.mock.calls[0] ?? [];
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer fixture-access-token');
  });

  it('같은 출처의 절대 URL로 보낸 실적 질의 POST에도 Bearer를 붙인다', async () => {
    const base = vi.fn<FinanceReferenceFetch>(async () => ok());
    await authFetch(base)(`${globalThis.location.origin}${FINANCE_DART_EARNINGS_ANALYSIS_PATH}`, {
      method: 'POST',
    });
    const [, init] = base.mock.calls[0] ?? [];
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer fixture-access-token');
  });

  it('다른 출처의 절대 URL 실적 질의 POST에는 Bearer를 붙이지 않고 요청도 보내지 않는다', async () => {
    const base = vi.fn<FinanceReferenceFetch>(async () => ok());
    await expect(
      authFetch(base)(`https://other.example.test${FINANCE_DART_EARNINGS_ANALYSIS_PATH}?x=1`, {
        method: 'POST',
      }),
    ).rejects.toMatchObject({ code: 'external_request' });
    expect(base).not.toHaveBeenCalled();
  });

  it('다른 origin의 실적 질의 POST는 요청하지 않고 거부한다', async () => {
    const base = vi.fn<FinanceReferenceFetch>(async () => ok());
    await expect(
      authFetch(base)(`https://other.example.test${FINANCE_DART_EARNINGS_ANALYSIS_PATH}`, {
        method: 'POST',
      }),
    ).rejects.toMatchObject({ code: 'external_request' });
    expect(base).not.toHaveBeenCalled();
  });

  it('세션이 없으면 실적 질의 POST를 보내지 않고 unauthenticated로 거부한다', async () => {
    const base = vi.fn<FinanceReferenceFetch>(async () => ok());
    await expect(
      authFetch(base, null)(FINANCE_DART_EARNINGS_ANALYSIS_PATH, { method: 'POST' }),
    ).rejects.toMatchObject({ code: 'unauthenticated' });
    expect(base).not.toHaveBeenCalled();
  });

  it('실적 질의 401은 세션 만료 처리(onUnauthorized)로 이어진다', async () => {
    const base = vi.fn<FinanceReferenceFetch>(async () => new Response(null, { status: 401 }));
    const onUnauthorized = vi.fn();
    const response = await authFetch(
      base,
      session,
      onUnauthorized,
    )(FINANCE_DART_EARNINGS_ANALYSIS_PATH, { method: 'POST' });
    expect(response.status).toBe(401);
    expect(onUnauthorized).toHaveBeenCalledWith(1);
  });
});
