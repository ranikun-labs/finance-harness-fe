import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { RetrievalProgress } from '@/components/analysis/RetrievalProgress';
import { DEMO_RETRIEVAL_STEPS } from '@/features/analysis/demoData';
import { I18nProvider } from '@/i18n/I18nContext';

describe('RetrievalProgress', () => {
  it('실패한 단계에만 단계별 재시도 버튼을 둔다', () => {
    const onRetry = vi.fn();
    render(
      <I18nProvider locale="ko">
        <RetrievalProgress steps={DEMO_RETRIEVAL_STEPS} onRetry={onRetry} />
      </I18nProvider>,
    );
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toHaveTextContent('지표 계산 다시 시도');
    fireEvent.click(buttons[0]);
    expect(onRetry).toHaveBeenCalledWith({ stage: 'calculate', status: 'failed' });
  });

  it('상태는 색이 아니라 라벨 텍스트로 보인다', () => {
    render(
      <I18nProvider locale="ko">
        <RetrievalProgress steps={DEMO_RETRIEVAL_STEPS} onRetry={() => {}} />
      </I18nProvider>,
    );
    expect(screen.getAllByText('완료', { selector: '[data-slot="badge"]' })).toHaveLength(2);
    expect(screen.getByText('실패', { selector: '[data-slot="badge"]' })).toBeInTheDocument();
  });
});
