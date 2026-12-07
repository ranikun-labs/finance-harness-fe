import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AnalysisDemo } from '@/components/analysis/AnalysisDemo';
import { DEMO_ANALYSIS, DEMO_CLAIMS, DEMO_RETRIEVAL_STEPS } from '@/features/analysis/demoData';
import type { DartEarningsAnalysis } from '@/features/analysis/types';
import { I18nProvider } from '@/i18n/I18nContext';

function renderDemo(result: DartEarningsAnalysis) {
  return render(
    <I18nProvider locale="ko">
      <AnalysisDemo
        companyName="예시 기업 A"
        result={result}
        steps={DEMO_RETRIEVAL_STEPS}
        claims={DEMO_CLAIMS}
      />
    </I18nProvider>,
  );
}

describe('AnalysisDemo 결측·방어 로직', () => {
  it('previousQuarter·priorYear가 null이어도 크래시하지 않는다', () => {
    renderDemo({ ...DEMO_ANALYSIS, previousQuarter: null, priorYear: null });
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('전년 동기가 NO_DATA면 전년 대비 6.1%를 보이지 않고 "미확인"으로 둔다', () => {
    renderDemo({ ...DEMO_ANALYSIS, revenueYoyPct: 6.1 });
    expect(screen.queryByText('6.1%')).toBeNull();
    expect(screen.getAllByText('미확인').length).toBeGreaterThan(0);
  });

  it('원문 링크는 dart.fss.or.kr https 링크만 나타난다', () => {
    const bad = {
      ...DEMO_ANALYSIS,
      current: { ...DEMO_ANALYSIS.current, originalUrl: 'https://evil.example.com/x' },
    };
    renderDemo(bad);
    const links = screen.queryAllByRole('link');
    expect(links.some((a) => a.getAttribute('href')?.includes('evil.example.com'))).toBe(false);
  });

  it('단위 "억 원"이 차트 제목에 표시된다', () => {
    const { container } = renderDemo(DEMO_ANALYSIS);
    expect(container.textContent).toContain('매출액 (억 원) 추이');
  });

  it('H1 보고서 라벨은 "2026 Q2 (3개월)"이다', () => {
    const { container } = renderDemo(DEMO_ANALYSIS);
    expect(container.textContent).toContain('2026 Q2 (3개월)');
  });

  it('UNSUPPORTED_CURRENCY 상태는 안내 문구를 보이고 수치를 숨긴다', () => {
    renderDemo({ ...DEMO_ANALYSIS, status: 'UNSUPPORTED_CURRENCY' });
    expect(screen.getByText(/통화는 지원하지 않아/)).toBeInTheDocument();
    expect(screen.queryByText('-4.4%')).toBeNull();
  });

  it('PARTIAL은 안내 문구를 보이고 퍼센트는 미확인이다', () => {
    renderDemo({ ...DEMO_ANALYSIS, status: 'PARTIAL' });
    expect(screen.getByText(/일부 값만 확인되었습니다/)).toBeInTheDocument();
    expect(screen.queryByText('-4.4%')).toBeNull();
  });
});
