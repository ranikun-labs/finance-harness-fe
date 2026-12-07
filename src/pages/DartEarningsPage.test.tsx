import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { MemoryRouter } from 'react-router';

import { DartEarningsPage, type DartEarningsQuery } from '@/pages/DartEarningsPage';
import type { DartEarningsAnalysis } from '@/features/analysis/types';
import type { DartEarningsFetch } from '@/features/analysis/dartEarningsApi';
import {
  createFinanceReferenceJournalFetch,
  type FinanceReferenceFetch,
  type FinanceReferenceSession,
} from '@/features/auth/financeReferenceAuth';
import { FINANCE_DART_EARNINGS_ANALYSIS_PATH } from '@/features/finance-api/financeApiBase';
import { I18nProvider } from '@/i18n/I18nContext';

const DISCLAIMER = '투자 권유가 아닙니다. 테스트용 합성 면책 문구.';

const CONFIGURED_OK: DartEarningsAnalysis = {
  status: 'OK',
  disclaimer: DISCLAIMER,
  request: { stockCode: '900001', bsnsYear: 2025, period: 'Q3', basis: 'CONSOLIDATED' },
  currency: 'KRW',
  disclosureStatus: 'CONFIRMED',
  current: {
    status: 'OK',
    bsnsYear: 2025,
    period: 'Q3',
    valueScope: 'QUARTER_3M',
    fiscalQuarter: 'Q3',
    reportedPeriodLabel: '제 1 기 3분기',
    revenueKrw: 118_020_000_000,
    operatingProfitKrw: 11_802_000_000,
    rceptNo: '20251114000001',
    rceptDate: '2025-11-14',
    originalUrl: 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20251114000001',
    notes: [],
  },
  previousQuarter: null,
  priorYear: null,
  metrics: {
    operatingMarginPct: 10,
    revenueQoqPct: null,
    operatingProfitQoqPct: null,
    revenueYoyPct: null,
    operatingProfitYoyPct: null,
  },
  notes: [],
  retrievedAtKst: '2026-12-07T09:00:00+09:00',
  interpretation: { status: 'GENERATED', text: '합성 해석 문장입니다.' },
};

const NOT_CONFIGURED: DartEarningsAnalysis = {
  ...CONFIGURED_OK,
  status: 'DATA_SOURCE_NOT_CONFIGURED',
  current: null,
  metrics: null,
  notes: ['DART 데이터 소스 미설정: 조회를 수행하지 않았습니다.'],
  interpretation: { status: 'SKIPPED', text: null },
};

function renderPage(query: DartEarningsQuery) {
  return render(
    <I18nProvider locale="ko">
      <DartEarningsPage queryAnalysis={query} />
    </I18nProvider>,
  );
}

function fillAndSubmit(stockCode: string, year = '2025') {
  fireEvent.change(screen.getByLabelText('종목코드'), { target: { value: stockCode } });
  fireEvent.change(screen.getByLabelText('회계연도'), { target: { value: year } });
  fireEvent.click(screen.getByRole('button', { name: '조회하기' }));
}

describe('기업 실적 조회 화면', () => {
  it('형식이 틀린 종목코드는 요청하지 않고 입력 오류를 보여준다', () => {
    const query = vi.fn<DartEarningsQuery>();
    renderPage(query);
    fillAndSubmit('12345');
    expect(query).not.toHaveBeenCalled();
    expect(screen.getByText('종목코드는 숫자 6자리로 입력해 주세요.')).toBeInTheDocument();
  });

  it('수치 OK 결과는 면책 문구·수치·계산 설명을 함께 보여준다', async () => {
    const query = vi.fn<DartEarningsQuery>(async () => ({ ok: true, data: CONFIGURED_OK }));
    renderPage(query);
    fillAndSubmit('900001');
    expect(await screen.findByText('합성 해석 문장입니다.')).toBeInTheDocument();
    expect(query).toHaveBeenCalledWith(
      { stockCode: '900001', bsnsYear: 2025, period: 'Q3', basis: 'CONSOLIDATED' },
      expect.any(AbortSignal),
    );
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();
    expect(screen.getAllByText(/1,180\.2/).length).toBeGreaterThan(0);
  });

  it('키 미설정 결과는 수치 없이 안내 문구와 면책만 보여주고 해석 영역은 숨긴다', async () => {
    renderPage(vi.fn<DartEarningsQuery>(async () => ({ ok: true, data: NOT_CONFIGURED })));
    fillAndSubmit('900001');
    expect(
      await screen.findByText(
        '공시 조회 설정이 없어 조회하지 않았습니다. 수치는 표시하지 않습니다.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();
    expect(screen.queryByText(/1,180\.2/)).toBeNull();
    expect(screen.queryByText('계산값 설명')).toBeNull();
  });

  it('해석이 GENERATED가 아니면 사유 문구만 보여준다', async () => {
    const omitted: DartEarningsAnalysis = {
      ...CONFIGURED_OK,
      interpretation: { status: 'OMITTED_POLICY_VIOLATION', text: null },
    };
    renderPage(vi.fn<DartEarningsQuery>(async () => ({ ok: true, data: omitted })));
    fillAndSubmit('900001');
    expect(
      await screen.findByText(
        '설명 문장에 투자 권유 표현이 있어 버렸습니다. 수치는 위 표를 확인하세요.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('계산값 설명')).toBeNull();
  });

  it('네트워크 실패는 수치 없이 재시도 안내를 보여준다', async () => {
    renderPage(vi.fn<DartEarningsQuery>(async () => ({ ok: false, error: { kind: 'network' } })));
    fillAndSubmit('900001');
    await waitFor(() =>
      expect(
        screen.getByText('네트워크 오류로 조회하지 못했습니다. 잠시 후 다시 시도해 주세요.'),
      ).toBeInTheDocument(),
    );
    expect(screen.queryByText(/억 원/)).toBeNull();
  });
});

describe('기업 실적 조회 화면의 인증 연결', () => {
  const session: FinanceReferenceSession = {
    accessToken: 'fixture-access-token',
    expiresAt: Date.now() + 60_000,
    epoch: 1,
  };

  function renderWithFetch(fetchImpl: DartEarningsFetch, authAvailable = true) {
    return render(
      <I18nProvider locale="ko">
        <MemoryRouter>
          <DartEarningsPage fetchImpl={fetchImpl} authAvailable={authAvailable} />
        </MemoryRouter>
      </I18nProvider>,
    );
  }

  it('인증 fetch를 주입하면 실적 질의 POST에 로그인 토큰을 붙인다', async () => {
    const base = vi.fn<FinanceReferenceFetch>(
      async () => new Response(JSON.stringify(CONFIGURED_OK), { status: 200 }),
    );
    renderWithFetch(createFinanceReferenceJournalFetch(base, () => session, vi.fn()));
    fillAndSubmit('900001');
    expect(await screen.findByText('합성 해석 문장입니다.')).toBeInTheDocument();
    const [input, init] = base.mock.calls[0] ?? [];
    expect(input).toBe(FINANCE_DART_EARNINGS_ANALYSIS_PATH);
    expect(init?.method).toBe('POST');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer fixture-access-token');
  });

  it('로그인하지 않은 상태에서는 요청 없이 로그인 필요 안내를 보여준다', async () => {
    const base = vi.fn<FinanceReferenceFetch>(async () => new Response(null, { status: 200 }));
    renderWithFetch(createFinanceReferenceJournalFetch(base, () => null, vi.fn()));
    fillAndSubmit('900001');
    expect(await screen.findByText('실적을 조회하려면 로그인해 주세요')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '로그인하고 실적 조회하기' })).toBeInTheDocument();
    expect(base).not.toHaveBeenCalled();
  });

  it('서버 401은 로그인 필요 안내로 바꾸고 수치를 보이지 않는다', async () => {
    renderWithFetch(async () => new Response(null, { status: 401 }));
    fillAndSubmit('900001');
    expect(await screen.findByText('실적을 조회하려면 로그인해 주세요')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '로그인하고 실적 조회하기' })).toBeInTheDocument();
    expect(screen.queryByText(/억 원/)).toBeNull();
  });

  it('인증 가능한 빌드에서 401을 받으면 로그인 링크를 보여준다', async () => {
    renderWithFetch(async () => new Response(null, { status: 401 }), true);
    fillAndSubmit('900001');
    expect(await screen.findByText('실적을 조회하려면 로그인해 주세요')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '로그인하고 실적 조회하기' })).toBeInTheDocument();
    expect(screen.queryByText('지금은 로그인할 수 없어요')).toBeNull();
  });

  it('인증이 꺼진 빌드에서 401을 받으면 로그인 링크 없이 로그인 불가 안내를 보여준다', async () => {
    renderWithFetch(async () => new Response(null, { status: 401 }), false);
    fillAndSubmit('900001');
    expect(await screen.findByText('지금은 로그인할 수 없어요')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '로그인하고 실적 조회하기' })).toBeNull();
    expect(screen.queryByText('실적을 조회하려면 로그인해 주세요')).toBeNull();
    expect(screen.queryByText(/억 원/)).toBeNull();
  });
});
