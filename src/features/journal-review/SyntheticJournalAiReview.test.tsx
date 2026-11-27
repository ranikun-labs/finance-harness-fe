import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SyntheticJournalAiReview } from './SyntheticJournalAiReview';

const review = {
  summary: '기록된 사실',
  observations: ['사용자 판단'],
  assumptions: ['가정 없음'],
  nextChecks: ['질문'],
  evidenceNote: '출처 revision 4',
};

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe('synthetic journal review', () => {
  it('discards an old response body that finishes parsing after a new revision completes', async () => {
    let resolveOldBody: (value: typeof review) => void = () => {};
    const oldBody = new Promise<typeof review>((resolve) => {
      resolveOldBody = resolve;
    });
    const parseOldBody = vi.fn(() => oldBody);
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: parseOldBody })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ...review, evidenceNote: '최신 revision 5' }),
      });
    vi.stubGlobal('fetch', fetcher);
    const view = render(<SyntheticJournalAiReview journalId="journal-a" revision={4} />);
    fireEvent.click(screen.getByRole('button', { name: 'AI 복기 시작' }));
    await waitFor(() => expect(parseOldBody).toHaveBeenCalledOnce());
    const oldSignal = fetcher.mock.calls[0][1].signal as AbortSignal;
    view.rerender(<SyntheticJournalAiReview journalId="journal-a" revision={5} />);
    expect(oldSignal.aborted).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'AI 복기 시작' }));
    await screen.findByText('최신 revision 5');
    await act(async () => {
      resolveOldBody(review);
      await oldBody;
    });
    expect(screen.getByText('최신 revision 5')).toBeInTheDocument();
    expect(screen.queryByText('출처 revision 4')).not.toBeInTheDocument();
  });
  it('does not replace a newer result when an aborted earlier selection returns last', async () => {
    let resolveOld: (value: Response) => void = () => {};
    const oldResponse = new Promise<Response>((resolve) => {
      resolveOld = resolve;
    });
    const fetcher = vi
      .fn()
      .mockReturnValueOnce(oldResponse)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ...review, evidenceNote: '새 결과' }),
      });
    vi.stubGlobal('fetch', fetcher);
    const view = render(<SyntheticJournalAiReview journalId="journal-a" revision={4} />);
    fireEvent.click(screen.getByRole('button', { name: 'AI 복기 시작' }));
    const oldSignal = fetcher.mock.calls[0][1].signal as AbortSignal;
    view.rerender(<SyntheticJournalAiReview journalId="journal-b" revision={4} />);
    expect(oldSignal.aborted).toBe(true);
    view.rerender(<SyntheticJournalAiReview journalId="journal-a" revision={4} />);
    fireEvent.click(screen.getByRole('button', { name: 'AI 복기 시작' }));
    await screen.findByText('새 결과');
    await act(async () => {
      resolveOld({ ok: true, json: async () => review } as Response);
      await oldResponse;
    });
    expect(screen.getByText('새 결과')).toBeInTheDocument();
    expect(screen.queryByText('출처 revision 4')).not.toBeInTheDocument();
  });
  it('discards a response arriving after the selected revision changes', async () => {
    let resolveResponse: (value: Response) => void = () => {};
    const pending = new Promise<Response>((resolve) => {
      resolveResponse = resolve;
    });
    const fetcher = vi.fn().mockReturnValue(pending);
    vi.stubGlobal('fetch', fetcher);
    sessionStorage.setItem('syntheticJournalReviewToken', 'synthetic');
    const view = render(<SyntheticJournalAiReview journalId="journal-a" revision={4} />);
    fireEvent.click(screen.getByRole('button', { name: 'AI 복기 시작' }));
    expect(fetcher).toHaveBeenCalledOnce();
    view.rerender(<SyntheticJournalAiReview journalId="journal-a" revision={5} />);
    resolveResponse({ ok: true, json: async () => review } as Response);
    await waitFor(() => expect(screen.getByRole('button', { name: 'AI 복기 시작' })).toBeEnabled());
    expect(screen.queryByText('출처 revision 4')).not.toBeInTheDocument();
  });

  it('fails closed for malformed response and clears a prior result', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => review })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ ...review, assumptions: [] }) });
    vi.stubGlobal('fetch', fetcher);
    render(<SyntheticJournalAiReview journalId="journal-a" revision={4} />);
    fireEvent.click(screen.getByRole('button', { name: 'AI 복기 시작' }));
    await screen.findByText('출처 revision 4');
    fireEvent.click(screen.getByRole('button', { name: 'AI 복기 시작' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('복기를 불러오지 못했습니다');
    expect(screen.queryByText('출처 revision 4')).not.toBeInTheDocument();
  });
});
