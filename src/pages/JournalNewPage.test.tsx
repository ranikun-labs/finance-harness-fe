import { resolveTransient } from '@/lib/transientNavigation';
import { StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Link, Route, Routes, useLocation, useNavigationType } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import {
  AUTH_ROUTE_PATHS,
  APP_ROUTE_PATHS,
  buildAppJournalDetailPath,
  buildAppJournalNewPath,
} from '@/constants/routes';
import {
  JournalCreatePortError,
  type JournalCreatePort,
} from '@/features/journal-new/model/journalCreatePort';
import {
  HttpJournalCreatePort,
  type JournalFetch,
} from '@/features/journal-new/adapter/HttpJournalCreatePort';
import { I18nProvider } from '@/i18n/I18nContext';
import { BottomNavigation } from '@/components/layout/BottomNavigation';
import { en } from '@/i18n/messages/en';
import { ko } from '@/i18n/messages/ko';
import { SAMPLE_DECISION_CONTEXT, type DecisionContextSnapshot } from '@/mocks/decisionContext';
import type { ReviewJournalHandoff } from '@/mocks/reviewResult';
import { AuthEntryPage } from '@/pages/AuthEntryPage';
import { JournalNewPage } from '@/pages/JournalNewPage';
import { DataMemoryRouter } from '@/test/DataMemoryRouter';

function DetailDestination() {
  const location = useLocation();
  const context = (
    (resolveTransient(location.state) ?? location.state) as {
      decisionContext?: DecisionContextSnapshot;
    } | null
  )?.decisionContext;

  return (
    <>
      <p data-testid="detail-destination">detail destination:{useNavigationType()}</p>
      <output data-testid="detail-context-state">
        {context ? JSON.stringify(context) : 'none'}
      </output>
    </>
  );
}

function ReviewDestination() {
  const location = useLocation();
  return <output data-testid="review-destination">review:{location.search}</output>;
}

function JournalNavigationHarness() {
  return (
    <>
      <BottomNavigation />
      <Routes>
        <Route path={APP_ROUTE_PATHS.journalNew} element={<JournalNewPage />} />
        <Route path={APP_ROUTE_PATHS.appHome} element={<p>Review destination</p>} />
        <Route path={APP_ROUTE_PATHS.journalList} element={<p>Journal destination</p>} />
      </Routes>
    </>
  );
}

/** 이탈 보호 확인(공통 ConfirmDialog). 열려 있지 않으면 null이다. */
const leaveDialog = () => screen.queryByRole('alertdialog', { name: ko.common.leaveGuard.title });
const chooseInLeaveDialog = (label: string) =>
  fireEvent.click(within(leaveDialog()!).getByRole('button', { name: label }));
const stayInDraft = () => chooseInLeaveDialog(ko.common.leaveGuard.stay);
const leaveDraft = () => chooseInLeaveDialog(ko.common.leaveGuard.leave);

function renderPage(
  path: string,
  locale: 'ko' | 'en' = 'ko',
  createPort?: JournalCreatePort,
  strict = false,
  state?: { decisionContext?: DecisionContextSnapshot; reviewHandoff?: ReviewJournalHandoff },
) {
  const [pathname, search = ''] = path.split('?');
  const routes = (
    <Routes>
      <Route
        path={APP_ROUTE_PATHS.journalNew}
        element={<JournalNewPage createPort={createPort} />}
      />
      <Route path={APP_ROUTE_PATHS.journalDetail} element={<DetailDestination />} />
      <Route path={APP_ROUTE_PATHS.journalList} element={<p>Journal destination</p>} />
      <Route path={APP_ROUTE_PATHS.ask} element={<ReviewDestination />} />
      <Route
        path={AUTH_ROUTE_PATHS.entry}
        element={<AuthEntryPage driver={{ resolve: async () => 'authenticated' }} />}
      />
    </Routes>
  );
  return render(
    <DataMemoryRouter initialEntries={[{ pathname, search: search ? `?${search}` : '', state }]}>
      <I18nProvider locale={locale}>
        {strict ? <StrictMode>{routes}</StrictMode> : routes}
      </I18nProvider>
    </DataMemoryRouter>,
  );
}

function fillInvestmentForm() {
  fireEvent.change(screen.getByLabelText('대상'), { target: { value: ' 기업 A ' } });
  fireEvent.click(screen.getByLabelText('관심'));
  fireEvent.change(screen.getByLabelText('왜 그렇게 판단했나요?'), {
    target: { value: ' 근거를 적는다. ' },
  });
  fireEvent.click(screen.getByRole('button', { name: '기록 시점 변경' }));
  fireEvent.change(screen.getByLabelText('기록 시점'), {
    target: { value: '2026-08-03T09:30' },
  });
}

function fillStudyForm() {
  fireEvent.change(screen.getByLabelText('무엇을 배웠나요?'), {
    target: { value: ' 공부 제목 ' },
  });
  fireEvent.change(screen.getByLabelText('핵심 정리'), { target: { value: ' 핵심 내용 ' } });
  fireEvent.click(screen.getByRole('button', { name: '질문 추가' }));
  const firstQuestion = screen.getByLabelText(/더 확인할 것 확인할 질문 1/);
  fireEvent.change(firstQuestion, { target: { value: ' 질문 하나 ' } });
  fireEvent.click(screen.getByRole('button', { name: '질문 추가' }));
  fireEvent.change(screen.getByLabelText('확인할 질문 2'), { target: { value: '질문 둘' } });
  fireEvent.click(screen.getByRole('button', { name: '질문 추가' }));
  fireEvent.change(screen.getByLabelText('확인할 질문 3'), { target: { value: '질문 하나 ' } });
  fireEvent.click(screen.getByRole('button', { name: '기록 시점 변경' }));
  fireEvent.change(screen.getByLabelText('기록 시점'), {
    target: { value: '2026-08-03T09:30' },
  });
}

const REVIEW_DECISION_HANDOFF: ReviewJournalHandoff = {
  kind: 'investment',
  originalQuestion: SAMPLE_DECISION_CONTEXT.originalQuestion,
  returnTarget: '/app/ask?q=context',
};

function deferredResult() {
  let resolve: (result: { journalId: string }) => void;
  let reject: (error: Error) => void;
  const promise = new Promise<{ journalId: string }>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return {
    promise,
    resolve: (result: { journalId: string }) => resolve!(result),
    reject: (error: Error) => reject!(error),
  };
}

// Model the BE key/payload replay contract and lose the first response AFTER commit.
function failingHttpPort(respond: () => Response) {
  const fetchMock = vi.fn<JournalFetch>(async () => respond());
  return {
    fetchMock,
    port: new HttpJournalCreatePort({ fetchImpl: fetchMock, timeZone: 'Asia/Seoul' }),
  };
}

function ambiguousHttpPort(failure: 'network' | 'timeout' | 'invalid_result' | 'server_error') {
  const journals = new Map<string, { body: string; journalId: string }>();
  const fetchMock = vi.fn<JournalFetch>(async (_input, init) => {
    const key = new Headers(init?.headers).get('Idempotency-Key')!;
    const body = String(init?.body);
    const existing = journals.get(key);
    if (existing) {
      if (existing.body !== body) return new Response(null, { status: 409 });
      return new Response(JSON.stringify({ journalId: existing.journalId }), { status: 201 });
    }
    journals.set(key, { body, journalId: `journal-${journals.size + 1}` });
    if (failure === 'timeout') throw new DOMException('Response timed out', 'TimeoutError');
    if (failure === 'network') throw new TypeError('Response lost');
    if (failure === 'server_error') return new Response(null, { status: 500 });
    return new Response('unreadable response', { status: 201 });
  });
  return {
    journals,
    fetchMock,
    port: new HttpJournalCreatePort({ fetchImpl: fetchMock, timeZone: 'Asia/Seoul' }),
  };
}

describe('JournalNewPage', () => {
  it('protects an edited journal draft on primary navigation and unload', async () => {
    render(
      <DataMemoryRouter initialEntries={[buildAppJournalNewPath('investment')]}>
        <I18nProvider locale="ko">
          <JournalNavigationHarness />
        </I18nProvider>
      </DataMemoryRouter>,
    );
    const field = screen.getByLabelText('대상');
    const cleanUnload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(cleanUnload);
    expect(cleanUnload.defaultPrevented).toBe(false);
    fireEvent.change(field, { target: { value: '보존할 초안' } });
    const dirtyUnload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirtyUnload);
    expect(dirtyUnload.defaultPrevented).toBe(true);

    for (const name of ['검토', '저널']) {
      // 새 탭·창으로 여는 클릭은 이 화면을 떠나지 않으므로 확인이 없다.
      fireEvent.click(screen.getByRole('link', { name }), { ctrlKey: true });
      expect(leaveDialog()).toBeNull();
      fireEvent.click(screen.getByRole('link', { name }));
      await waitFor(() => expect(leaveDialog()).toBeInTheDocument());
      // 같은 확인이 뜨고, 머무르면 입력이 그대로다.
      expect(leaveDialog()).toHaveAccessibleDescription(ko.common.leaveGuard.description);
      stayInDraft();
      await waitFor(() => expect(leaveDialog()).toBeNull());
      expect(field).toHaveValue('보존할 초안');
    }
    fireEvent.click(screen.getByRole('link', { name: '검토' }));
    await waitFor(() => expect(leaveDialog()).toBeInTheDocument());
    leaveDraft();
    expect(await screen.findByText('Review destination')).toBeInTheDocument();
    const afterLeaving = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(afterLeaving);
    expect(afterLeaving.defaultPrevented).toBe(false);
  });
  it.each(['network', 'timeout', 'invalid_result', 'server_error'] as const)(
    'replays a committed investment after %s and edit/revert without another Journal',
    async (failure) => {
      const { port, journals, fetchMock } = ambiguousHttpPort(failure);
      renderPage(buildAppJournalNewPath('investment'), 'ko', port, true);
      fillInvestmentForm();
      fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));
      await screen.findByRole('alert');
      const reasoning = screen.getByLabelText('왜 그렇게 판단했나요?');
      fireEvent.change(reasoning, { target: { value: '수정한 근거' } });
      fireEvent.change(reasoning, { target: { value: '근거를 적는다.' } });
      fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));
      await screen.findByTestId('detail-destination');
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls[1][1]).toEqual(fetchMock.mock.calls[0][1]);
      expect(journals.size).toBe(1);
    },
  );

  it('keeps both ambiguous study submissions so A/B/A replays the original key', async () => {
    const { port, journals, fetchMock } = ambiguousHttpPort('network');
    renderPage(buildAppJournalNewPath('study'), 'ko', port);
    fillStudyForm();
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));
    await screen.findByRole('alert');
    const content = screen.getByLabelText('핵심 정리');
    fireEvent.change(content, { target: { value: '다른 내용' } });
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));
    await screen.findByRole('alert');
    fireEvent.change(content, { target: { value: '핵심 내용' } });
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));
    await screen.findByTestId('detail-destination');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[2][1]).toEqual(fetchMock.mock.calls[0][1]);
    expect(journals.size).toBe(2);
  });

  it('warns in the new-submission dialog that confirming can create one more identical record', async () => {
    const { port, fetchMock } = ambiguousHttpPort('network');
    renderPage(buildAppJournalNewPath('investment'), 'ko', port);
    fillInvestmentForm();
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: ko.app.journalNew.form.newSubmission }));
    const confirm = screen.getByRole('dialog', {
      name: ko.app.journalNew.form.newSubmissionConfirmTitle,
    });
    expect(confirm).toHaveAccessibleDescription(
      '이전 기록이 이미 저장됐을 수 있어요. 새로 시작해 저장하면 같은 내용의 기록이 하나 더 생길 수 있어요. 새로 시작할까요?',
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fireEvent.click(
      within(confirm).getByRole('button', { name: ko.app.journalNew.form.newSubmission }),
    );
    // 저장 요청은 마이크로태스크에서 보내질 수 있으므로, 확인 처리 후 대기열을 비운 뒤에 센다.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    // 확인이 실제로 처리됐음을 먼저 확인해, 아무 일도 일어나지 않은 상태가 통과하지 않게 한다.
    expect(
      screen.queryByRole('dialog', { name: ko.app.journalNew.form.newSubmissionConfirmTitle }),
    ).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('only creates an additional identical Journal after confirming a new submission', async () => {
    const { port, journals, fetchMock } = ambiguousHttpPort('network');
    renderPage(buildAppJournalNewPath('investment'), 'ko', port);
    fillInvestmentForm();
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: ko.app.journalNew.form.newSubmission }));
    const confirm = screen.getByRole('dialog', {
      name: ko.app.journalNew.form.newSubmissionConfirmTitle,
    });
    expect(confirm).toHaveAccessibleDescription(ko.app.journalNew.form.newSubmissionConfirm);
    fireEvent.click(
      within(confirm).getByRole('button', { name: ko.app.journalNew.form.newSubmissionKeep }),
    );
    expect(
      screen.getByRole('button', { name: ko.app.journalNew.form.newSubmission }),
    ).toBeEnabled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: ko.app.journalNew.form.newSubmission }));
    fireEvent.click(
      within(
        screen.getByRole('dialog', { name: ko.app.journalNew.form.newSubmissionConfirmTitle }),
      ).getByRole('button', { name: ko.app.journalNew.form.newSubmission }),
    );
    expect(screen.queryByRole('button', { name: ko.app.journalNew.form.newSubmission })).toBeNull();
    expect(screen.getByLabelText('대상')).toHaveValue(' 기업 A ');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));
    await screen.findByRole('alert');
    expect(journals.size).toBe(2);
    expect(fetchMock.mock.calls[1][1]?.headers).not.toEqual(fetchMock.mock.calls[0][1]?.headers);
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    await screen.findByTestId('detail-destination');
    expect(fetchMock.mock.calls[2][1]).toEqual(fetchMock.mock.calls[1][1]);
    expect(journals.size).toBe(2);
  });

  it('preserves the key when cancelling new submission after a lost response', async () => {
    const { port, journals, fetchMock } = ambiguousHttpPort('network');
    renderPage(buildAppJournalNewPath('investment'), 'ko', port);
    fillInvestmentForm();
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: ko.app.journalNew.form.newSubmission }));
    fireEvent.click(screen.getByRole('button', { name: ko.app.journalNew.form.newSubmissionKeep }));
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    await screen.findByTestId('detail-destination');
    expect(fetchMock.mock.calls[1][1]).toEqual(fetchMock.mock.calls[0][1]);
    expect(journals.size).toBe(1);
  });

  it('uses a fresh key for an identical entry started after successful navigation', async () => {
    const create = vi.fn<JournalCreatePort['create']>().mockResolvedValue({ journalId: 'saved' });
    const first = renderPage(buildAppJournalNewPath('investment'), 'ko', { create });
    fillInvestmentForm();
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));
    await screen.findByTestId('detail-destination');
    first.unmount();
    renderPage(buildAppJournalNewPath('investment'), 'ko', { create });
    fillInvestmentForm();
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));
    await screen.findByTestId('detail-destination');
    expect(create.mock.calls[1][0]).toEqual(create.mock.calls[0][0]);
    expect(create.mock.calls[1][1]).not.toBe(create.mock.calls[0][1]);
  });

  it('keeps decision handoff fields user-owned and does not prefill action, reasoning, or emotion', () => {
    const reviewHandoff: ReviewJournalHandoff = {
      kind: 'investment',
      originalQuestion: '이 대상의 판단을 어떻게 기록할까?',
      returnTarget: '/app/ask?q=이+대상의+판단을+어떻게+기록할까?',
    };
    renderPage(buildAppJournalNewPath('investment'), 'ko', undefined, false, { reviewHandoff });

    expect(
      screen.getByRole('heading', { name: ko.app.journalNew.handoff.originHeading }),
    ).toBeInTheDocument();
    expect(screen.getByText(reviewHandoff.originalQuestion)).toBeInTheDocument();
    expect(screen.getByLabelText('대상')).toHaveValue('');
    expect(screen.getByLabelText('왜 그렇게 판단했나요?')).toHaveValue('');
    expect(screen.getByLabelText('관심')).not.toBeChecked();
    expect(screen.getByLabelText('FOMO')).not.toBeChecked();
  });

  it('hydrates an editable learning draft from visible review content only', () => {
    const reviewHandoff: ReviewJournalHandoff = {
      kind: 'study',
      originalQuestion: '실적을 어떻게 복기할까?',
      returnTarget: '/app/ask?q=실적을+어떻게+복기할까?',
      learningDraft: {
        title: '실적을 어떻게 복기할까?',
        keyContent: '화면에 표시된 검토 안내',
        openQuestions: ['확인할 질문 하나', '확인할 질문 하나'],
      },
    };
    renderPage(buildAppJournalNewPath('study'), 'ko', undefined, false, { reviewHandoff });

    expect(screen.getByText(ko.app.journalNew.handoff.learningDraftNotice)).toBeInTheDocument();
    const draft = reviewHandoff.learningDraft;
    expect(draft).toBeDefined();
    const title = screen.getByLabelText('무엇을 배웠나요?');
    const keyContent = screen.getByLabelText('핵심 정리');
    expect(title).toHaveValue(draft!.title);
    expect(keyContent).toHaveValue(draft!.keyContent);

    const firstQuestion = screen.getByLabelText(/더 확인할 것 확인할 질문 1/);
    expect(firstQuestion).toHaveValue('확인할 질문 하나');
    fireEvent.change(title, { target: { value: '내가 고친 학습 제목' } });
    fireEvent.click(screen.getByRole('button', { name: '질문 1 삭제' }));
    expect(title).toHaveValue('내가 고친 학습 제목');
    expect(screen.getByLabelText(/더 확인할 것 확인할 질문 1/)).toHaveValue('확인할 질문 하나');
  });

  it('returns a partial Review handoff target and keeps dirty warning behavior', async () => {
    const reviewHandoff: ReviewJournalHandoff = {
      kind: 'study',
      originalQuestion: '다시 검토할 질문',
      returnTarget: '/app/ask?q=다시+검토할+질문&fixture=partial',
      learningDraft: { title: '초안', keyContent: '내용', openQuestions: [] },
    };
    renderPage(buildAppJournalNewPath('study'), 'ko', undefined, false, { reviewHandoff });

    fireEvent.change(screen.getByLabelText('무엇을 배웠나요?'), {
      target: { value: '수정한 제목' },
    });
    fireEvent.click(screen.getByRole('button', { name: ko.app.journalNew.handoff.returnToReview }));
    await waitFor(() => expect(leaveDialog()).toBeInTheDocument());
    stayInDraft();
    await waitFor(() => expect(leaveDialog()).toBeNull());
    expect(screen.getByRole('heading', { name: ko.app.journalNew.study })).toBeInTheDocument();
    expect(screen.getByLabelText('무엇을 배웠나요?')).toHaveValue('수정한 제목');

    fireEvent.click(screen.getByRole('button', { name: ko.app.journalNew.handoff.returnToReview }));
    await waitFor(() => expect(leaveDialog()).toBeInTheDocument());
    leaveDraft();
    const reviewDestination = (await screen.findByTestId('review-destination')).textContent ?? '';
    const search = new URLSearchParams(reviewDestination.replace(/^review:/, ''));
    expect(search.get('q')).toBeNull();
    expect(search.get('fixture')).toBe('partial');
  });

  it('returns a pristine full Review handoff to its exact originating URL', () => {
    const reviewHandoff: ReviewJournalHandoff = {
      kind: 'study',
      originalQuestion: '전체 결과를 다시 볼 질문',
      returnTarget: '/app/ask?q=전체+결과를+다시+볼+질문',
      learningDraft: { title: '초안', keyContent: '내용', openQuestions: [] },
    };
    renderPage(buildAppJournalNewPath('study'), 'ko', undefined, false, { reviewHandoff });

    fireEvent.click(screen.getByRole('button', { name: ko.app.journalNew.handoff.returnToReview }));

    const search = new URLSearchParams(
      (screen.getByTestId('review-destination').textContent ?? '').replace(/^review:/, ''),
    );
    expect(search.get('q')).toBeNull();
    expect(search.get('fixture')).toBeNull();
  });

  it('returns a pristine partial Review to its exact originating variant', () => {
    const reviewHandoff: ReviewJournalHandoff = {
      kind: 'study',
      originalQuestion: '부분 결과를 다시 볼 질문',
      returnTarget: '/app/ask?q=부분+결과를+다시+볼+질문&fixture=partial',
      learningDraft: { title: '초안', keyContent: '내용', openQuestions: ['확인할 것'] },
    };
    renderPage(buildAppJournalNewPath('study'), 'ko', undefined, false, { reviewHandoff });

    fireEvent.click(screen.getByRole('button', { name: ko.app.journalNew.handoff.returnToReview }));

    const search = new URLSearchParams(
      (screen.getByTestId('review-destination').textContent ?? '').replace(/^review:/, ''),
    );
    expect(search.get('q')).toBeNull();
    expect(search.get('fixture')).toBe('partial');
  });

  it('allows a Review-derived Learning Draft to be fully discarded without saving', () => {
    const create: JournalCreatePort['create'] = vi.fn().mockResolvedValue({
      journalId: 'must-not-save',
    });
    const reviewHandoff: ReviewJournalHandoff = {
      kind: 'study',
      originalQuestion: '완전히 버릴 초안',
      returnTarget: '/app/ask?q=완전히+버릴+초안',
      learningDraft: {
        title: '자동으로 채워진 제목',
        keyContent: '화면에 표시된 학습 핵심',
        openQuestions: ['첫 질문', '두 번째 질문'],
      },
    };
    renderPage(buildAppJournalNewPath('study'), 'ko', { create }, false, { reviewHandoff });

    fireEvent.change(screen.getByLabelText('무엇을 배웠나요?'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('핵심 정리'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: '질문 1 삭제' }));
    fireEvent.click(screen.getByRole('button', { name: '질문 1 삭제' }));

    expect(screen.getByLabelText('무엇을 배웠나요?')).toHaveValue('');
    expect(screen.getByLabelText('핵심 정리')).toHaveValue('');
    expect(screen.getByText('0 / 10')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /질문 \d+ 삭제/ })).not.toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });

  it('presents the immutable minimum Decision Context and keeps optional evidence separate', () => {
    renderPage(buildAppJournalNewPath('investment'), 'ko', undefined, false, {
      decisionContext: SAMPLE_DECISION_CONTEXT,
      reviewHandoff: REVIEW_DECISION_HANDOFF,
    });

    const panel = screen.getByTestId('decision-context-capture');
    const contextSwitch = within(panel).getByRole('switch');
    expect(contextSwitch).toHaveAttribute('aria-checked', 'true');
    expect(
      within(panel).getByText(ko.app.journalNew.decisionContext.originalQuestionLabel),
    ).toBeInTheDocument();
    expect(within(panel).getByText(SAMPLE_DECISION_CONTEXT.originalQuestion)).toBeInTheDocument();
    expect(within(panel).getAllByRole('checkbox')).toHaveLength(
      SAMPLE_DECISION_CONTEXT.optionalEvidence.length,
    );
    expect(within(panel).getAllByRole('listitem')).toHaveLength(
      SAMPLE_DECISION_CONTEXT.checklist.length,
    );
    expect(
      within(panel).getByText(ko.app.journalNew.decisionContext.immutableNotice),
    ).toBeInTheDocument();

    const firstEvidence = within(panel).getAllByRole('checkbox')[0];
    expect(firstEvidence).toBeChecked();
    fireEvent.click(firstEvidence);
    expect(firstEvidence).not.toBeChecked();

    fireEvent.click(contextSwitch);
    expect(contextSwitch).toHaveAttribute('aria-checked', 'false');
    expect(
      within(panel).queryByText(SAMPLE_DECISION_CONTEXT.originalQuestion),
    ).not.toBeInTheDocument();
    expect(within(panel).queryAllByRole('checkbox')).toHaveLength(0);

    fireEvent.click(contextSwitch);
    expect(contextSwitch).toHaveAttribute('aria-checked', 'true');
    expect(within(panel).getAllByRole('listitem')).toHaveLength(
      SAMPLE_DECISION_CONTEXT.checklist.length,
    );
    expect(within(panel).getAllByRole('checkbox')[0]).not.toBeChecked();
  });

  it('guards context selection changes and clears the warning when restored', async () => {
    render(
      <DataMemoryRouter
        initialEntries={[
          {
            pathname: APP_ROUTE_PATHS.journalNew,
            search: '?type=investment',
            state: {
              decisionContext: SAMPLE_DECISION_CONTEXT,
              reviewHandoff: REVIEW_DECISION_HANDOFF,
            },
          },
        ]}
      >
        <I18nProvider locale="ko">
          <JournalNavigationHarness />
        </I18nProvider>
      </DataMemoryRouter>,
    );
    const panel = screen.getByTestId('decision-context-capture');
    const toggle = within(panel).getByRole('switch');
    const unloadingIsBlocked = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(unloadingIsBlocked()).toBe(false);
    fireEvent.click(toggle);
    expect(unloadingIsBlocked()).toBe(true);
    fireEvent.click(screen.getByRole('link', { name: '검토' }));
    await waitFor(() => expect(leaveDialog()).toBeInTheDocument());
    stayInDraft();
    await waitFor(() => expect(leaveDialog()).toBeNull());
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(toggle);
    expect(unloadingIsBlocked()).toBe(false);

    const evidence = within(panel).getAllByRole('checkbox')[0];
    const initiallyChecked = (evidence as HTMLInputElement).checked;
    fireEvent.click(evidence);
    expect(unloadingIsBlocked()).toBe(true);
    fireEvent.click(screen.getByRole('link', { name: '저널' }));
    await waitFor(() => expect(leaveDialog()).toBeInTheDocument());
    stayInDraft();
    await waitFor(() => expect(leaveDialog()).toBeNull());
    expect((evidence as HTMLInputElement).checked).toBe(!initiallyChecked);
    fireEvent.click(evidence);
    expect(unloadingIsBlocked()).toBe(false);
    fireEvent.click(screen.getByRole('link', { name: '검토' }));
    expect(await screen.findByText('Review destination')).toBeInTheDocument();
    expect(leaveDialog()).toBeNull();
  });

  it('does not expose Decision Context on a direct Decision Entry route', () => {
    renderPage(buildAppJournalNewPath('investment'), 'ko');

    expect(screen.queryByTestId('decision-context-capture')).not.toBeInTheDocument();
  });

  it('keeps the create command unchanged and does not pass unread context to the detail page', async () => {
    const create = vi.fn().mockResolvedValue({ journalId: 'context-on' });
    renderPage(buildAppJournalNewPath('investment'), 'ko', { create }, false, {
      decisionContext: SAMPLE_DECISION_CONTEXT,
      reviewHandoff: REVIEW_DECISION_HANDOFF,
    });

    const panel = screen.getByTestId('decision-context-capture');
    fireEvent.click(within(panel).getAllByRole('checkbox')[0]);
    fillInvestmentForm();
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));

    await waitFor(() =>
      expect(screen.getByTestId('detail-destination')).toHaveTextContent('REPLACE'),
    );
    expect(create).toHaveBeenCalledWith(
      {
        type: 'investment',
        assetName: '기업 A',
        occurredAt: '2026-08-03T09:30',
        action: 'interest',
        reasoning: '근거를 적는다.',
        emotion: undefined,
      },
      expect.stringMatching(/^[A-Za-z0-9][A-Za-z0-9._~-]{0,127}$/),
    );

    // 상세 화면은 이 값을 읽지 않으므로 저장 뒤 다음 화면으로 넘기지 않는다.
    expect(screen.getByTestId('detail-context-state')).toHaveTextContent('none');
  });

  it('omits Decision Context on OFF navigation without changing the create command', async () => {
    const create = vi.fn().mockResolvedValue({ journalId: 'context-off' });
    renderPage(buildAppJournalNewPath('investment'), 'ko', { create }, false, {
      decisionContext: SAMPLE_DECISION_CONTEXT,
      reviewHandoff: REVIEW_DECISION_HANDOFF,
    });

    fireEvent.click(screen.getByRole('switch'));
    fillInvestmentForm();
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));

    await waitFor(() =>
      expect(screen.getByTestId('detail-destination')).toHaveTextContent('REPLACE'),
    );
    expect(create).toHaveBeenCalledWith(
      {
        type: 'investment',
        assetName: '기업 A',
        occurredAt: '2026-08-03T09:30',
        action: 'interest',
        reasoning: '근거를 적는다.',
        emotion: undefined,
      },
      expect.stringMatching(/^[A-Za-z0-9][A-Za-z0-9._~-]{0,127}$/),
    );
    expect(screen.getByTestId('detail-context-state')).toHaveTextContent('none');
  });

  it.each([
    [buildAppJournalNewPath('investment'), ko.app.journalNew.investment],
    [buildAppJournalNewPath('study'), ko.app.journalNew.study],
  ])('renders the focused %s editor title', (path, title) => {
    renderPage(path);

    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: ko.app.journalNew.typeChange.action }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: /^판단 기록$/,
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: /^학습 노트$/,
      }),
    ).not.toBeInTheDocument();
  });

  it('keeps occurredAt secondary until the user opens its explicit editor', () => {
    renderPage(buildAppJournalNewPath('investment'));

    expect(screen.queryByLabelText('기록 시점')).not.toBeInTheDocument();
    expect(screen.getByText(ko.app.journalNew.form.investment.occurredAt.now)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '기록 시점 변경' }));
    const occurredAt = screen.getByLabelText('기록 시점');
    expect(occurredAt).toHaveAttribute('type', 'datetime-local');
    expect((occurredAt as HTMLInputElement).value).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);

    fireEvent.change(occurredAt, { target: { value: '2025-01-02T03:04' } });
    expect(occurredAt).toHaveValue('2025-01-02T03:04');
  });

  it('presents a focused entry choice when no journal type is selected', async () => {
    renderPage(APP_ROUTE_PATHS.journalNew);

    expect(
      screen.getByRole('heading', { level: 1, name: ko.app.journalNew.entryChoice.heading }),
    ).toBeInTheDocument();
    expect(screen.getByText(ko.app.journalNew.entryChoice.prompt)).toBeInTheDocument();
    expect(screen.getByText(ko.app.journalNew.entryChoice.authUnavailable)).toBeInTheDocument();
    expect(
      screen.getByRole('link', {
        name: new RegExp(ko.app.journalNew.entryChoice.investment.title),
      }),
    ).toHaveAttribute('href', AUTH_ROUTE_PATHS.entry);
    expect(
      screen.getByRole('link', { name: new RegExp(ko.app.journalNew.entryChoice.study.title) }),
    ).toHaveAttribute('href', AUTH_ROUTE_PATHS.entry);
    expect(screen.queryByLabelText('대상')).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('link', {
        name: new RegExp(ko.app.journalNew.entryChoice.investment.title),
      }),
    );
    fireEvent.click(screen.getByTestId('auth-provider-cta'));
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: ko.app.journalNew.investment }),
      ).toBeInTheDocument(),
    );
  });

  it('opens only the learning-note editor when that entry choice is selected', async () => {
    renderPage(APP_ROUTE_PATHS.journalNew);
    fireEvent.click(
      screen.getByRole('link', { name: new RegExp(ko.app.journalNew.entryChoice.study.title) }),
    );
    fireEvent.click(screen.getByTestId('auth-provider-cta'));

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: ko.app.journalNew.study })).toBeInTheDocument(),
    );
    expect(screen.getByLabelText('무엇을 배웠나요?')).toBeInTheDocument();
    expect(screen.queryByLabelText('대상')).not.toBeInTheDocument();
  });

  it.each([
    `${APP_ROUTE_PATHS.journalNew}?type=unknown`,
    `${APP_ROUTE_PATHS.journalNew}?type=investment&type=study`,
  ])('renders local invalid-type guidance for %s', (path) => {
    renderPage(path);

    expect(
      screen.getByRole('heading', { level: 1, name: ko.app.journalNew.invalidType.heading }),
    ).toBeInTheDocument();
    expect(screen.getByText(ko.app.journalNew.invalidType.description)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: ko.app.journalNew.invalidType.investmentAction }),
    ).toHaveAttribute('href', AUTH_ROUTE_PATHS.entry);
    expect(
      screen.getByRole('link', { name: ko.app.journalNew.invalidType.studyAction }),
    ).toHaveAttribute('href', AUTH_ROUTE_PATHS.entry);
  });

  it('normalizes invalid-type auth cancellation to the Journal Entry Choice', async () => {
    renderPage(`${APP_ROUTE_PATHS.journalNew}?type=unknown`);

    fireEvent.click(
      screen.getByRole('link', { name: ko.app.journalNew.invalidType.investmentAction }),
    );
    expect(screen.getByTestId('auth-entry')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: ko.auth.entry.cancelEntry }));

    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: ko.app.journalNew.entryChoice.heading }),
      ).toBeInTheDocument(),
    );
  });

  it('uses English invalid-type copy when the app locale is English', () => {
    renderPage(`${APP_ROUTE_PATHS.journalNew}?type=Investment`, 'en');

    expect(
      screen.getByRole('heading', { level: 1, name: en.app.journalNew.invalidType.heading }),
    ).toBeInTheDocument();
    expect(screen.getByText(en.app.journalNew.invalidType.description)).toBeInTheDocument();
  });

  it('uses English entry-choice naming when the app locale is English', () => {
    renderPage(APP_ROUTE_PATHS.journalNew, 'en');

    expect(
      screen.getByRole('heading', { level: 1, name: en.app.journalNew.entryChoice.heading }),
    ).toBeInTheDocument();
    expect(screen.getByText(en.app.journalNew.entryChoice.prompt)).toBeInTheDocument();
    expect(screen.getByText(en.app.journalNew.entryChoice.authUnavailable)).toBeInTheDocument();
    expect(
      screen.getByRole('link', {
        name: new RegExp(en.app.journalNew.entryChoice.investment.title),
      }),
    ).toHaveAttribute('href', AUTH_ROUTE_PATHS.entry);
    expect(
      screen.getByRole('link', { name: new RegExp(en.app.journalNew.entryChoice.study.title) }),
    ).toHaveAttribute('href', AUTH_ROUTE_PATHS.entry);
  });

  it('validates investment entries in place without saving or navigation', async () => {
    renderPage(buildAppJournalNewPath('investment'));
    fireEvent.click(screen.getByRole('button', { name: '입력 확인' }));
    expect(screen.getAllByRole('alert')).not.toHaveLength(0);
    await waitFor(() => expect(document.activeElement).toHaveAttribute('id', 'assetName'));
    fireEvent.change(screen.getByLabelText('대상'), { target: { value: '기업 A' } });
    fireEvent.click(screen.getByLabelText('관심'));
    fireEvent.change(screen.getByLabelText('왜 그렇게 판단했나요?'), {
      target: { value: '근거를 적는다.' },
    });
    fireEvent.click(screen.getByRole('button', { name: '입력 확인' }));
    expect(screen.getByRole('status')).toHaveTextContent('아직 저장되지 않았어요');
  });

  it('focuses the first action radio when action is the first invalid field', async () => {
    renderPage(buildAppJournalNewPath('investment'));
    fireEvent.change(screen.getByLabelText('대상'), { target: { value: '기업 A' } });
    fireEvent.click(screen.getByRole('button', { name: '입력 확인' }));
    await waitFor(() => expect(screen.getByLabelText('관심')).toHaveFocus());
  });

  it('maps study open questions by line and exposes no bottom navigation', () => {
    renderPage(buildAppJournalNewPath('study'));
    expect(screen.queryByLabelText(/더 확인할 것/)).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: '주요 화면 이동' })).not.toBeInTheDocument();
  });

  it('keeps ordered open question items in the controlled editor', () => {
    renderPage(buildAppJournalNewPath('study'));
    fireEvent.click(screen.getByRole('button', { name: '질문 추가' }));
    const firstQuestion = screen.getByLabelText(/더 확인할 것 확인할 질문 1/);
    fireEvent.change(firstQuestion, { target: { value: '질문 하나' } });
    fireEvent.click(screen.getByRole('button', { name: '질문 추가' }));
    const secondQuestion = screen.getByLabelText('확인할 질문 2');
    fireEvent.change(secondQuestion, { target: { value: '질문 둘' } });
    expect(firstQuestion).toHaveValue('질문 하나');
    expect(secondQuestion).toHaveValue('질문 둘');
  });

  it('returns to pristine and opens entry choice without confirm after open questions are cleared', async () => {
    renderPage(buildAppJournalNewPath('study'));
    fireEvent.click(screen.getByRole('button', { name: '질문 추가' }));
    fireEvent.change(screen.getByLabelText(/더 확인할 것 확인할 질문 1/), {
      target: { value: '질문 하나' },
    });
    fireEvent.click(screen.getByRole('button', { name: '질문 1 삭제' }));
    fireEvent.click(screen.getByRole('button', { name: ko.app.journalNew.typeChange.action }));
    expect(leaveDialog()).toBeNull();
    expect(
      await screen.findByRole('heading', { name: ko.app.journalNew.entryChoice.heading }),
    ).toBeInTheDocument();
  });

  it('returns from entry choice to the journal list', () => {
    renderPage(APP_ROUTE_PATHS.journalNew);
    fireEvent.click(screen.getByRole('link', { name: '저널로 돌아가기' }));
    expect(screen.getByText('Journal destination')).toBeInTheDocument();
  });

  it('confirms before leaving a dirty direct-entry form for the journal', async () => {
    renderPage(buildAppJournalNewPath('study'));
    fireEvent.change(screen.getByLabelText('무엇을 배웠나요?'), { target: { value: '내용' } });
    const back = screen.getByRole('button', { name: '취소' });
    fireEvent.click(back);
    await waitFor(() => expect(leaveDialog()).toBeInTheDocument());
    stayInDraft();
    await waitFor(() => expect(leaveDialog()).toBeNull());
    expect(screen.getByLabelText('무엇을 배웠나요?')).toHaveValue('내용');
    fireEvent.click(back);
    await waitFor(() => expect(leaveDialog()).toBeInTheDocument());
    leaveDraft();
    expect(await screen.findByText('Journal destination')).toBeInTheDocument();
  });

  it('keeps the current form on cancel and opens entry choice on confirm', async () => {
    renderPage(buildAppJournalNewPath('study'));
    fireEvent.click(screen.getByRole('button', { name: '질문 추가' }));
    fireEvent.change(screen.getByLabelText(/더 확인할 것 확인할 질문 1/), {
      target: { value: '질문 하나' },
    });

    fireEvent.click(screen.getByRole('button', { name: ko.app.journalNew.typeChange.action }));
    await waitFor(() => expect(leaveDialog()).toBeInTheDocument());
    stayInDraft();
    await waitFor(() => expect(leaveDialog()).toBeNull());
    expect(
      screen.getByRole('heading', { level: 1, name: ko.app.journalNew.study }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/더 확인할 것 확인할 질문 1/)).toHaveValue('질문 하나');

    fireEvent.click(screen.getByRole('button', { name: ko.app.journalNew.typeChange.action }));
    await waitFor(() => expect(leaveDialog()).toBeInTheDocument());
    leaveDraft();
    expect(
      await screen.findByRole('heading', { name: ko.app.journalNew.entryChoice.heading }),
    ).toBeInTheDocument();
  });

  it('validates a blank open-question item and keeps its accessible error state', async () => {
    renderPage(buildAppJournalNewPath('study'));
    fireEvent.change(screen.getByLabelText('무엇을 배웠나요?'), { target: { value: '주제' } });
    fireEvent.change(screen.getByLabelText('핵심 정리'), { target: { value: '핵심' } });
    fireEvent.click(screen.getByRole('button', { name: '질문 추가' }));
    const question = screen.getByLabelText(/더 확인할 것 확인할 질문 1/);

    fireEvent.click(screen.getByRole('button', { name: '입력 확인' }));

    expect(question).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
    await waitFor(() => expect(question).toHaveFocus());
  });

  it('limits open questions to ten without deduplicating user entries', () => {
    renderPage(buildAppJournalNewPath('study'));
    const addQuestion = () => fireEvent.click(screen.getByRole('button', { name: '질문 추가' }));
    for (let index = 0; index < 10; index += 1) addQuestion();

    expect(screen.getByText('10 / 10')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '질문 추가' })).toBeDisabled();
    expect(screen.getAllByRole('button', { name: /질문 \d+ 삭제/ })).toHaveLength(10);
  });

  it('keeps the production flow validation-only when no port is injected', () => {
    renderPage(buildAppJournalNewPath('investment'));
    fillInvestmentForm();
    fireEvent.click(screen.getByRole('button', { name: '입력 확인' }));

    expect(screen.getByRole('status')).toHaveTextContent('아직 저장되지 않았어요');
    expect(screen.queryByText('테스트 흐름이며 저장되지 않습니다.')).not.toBeInTheDocument();
  });

  it('submits a valid command once and navigates with the encoded result id', async () => {
    let resolveCreate: (result: { journalId: string }) => void;
    const create = vi.fn(
      () =>
        new Promise<{ journalId: string }>((resolve) => {
          resolveCreate = resolve;
        }),
    );
    renderPage(buildAppJournalNewPath('investment'), 'ko', { create });
    fillInvestmentForm();

    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));
    fireEvent.submit(screen.getByRole('button', { name: '테스트 제출 중' }).closest('form')!);
    expect(screen.queryByRole('button', { name: ko.app.journalNew.form.newSubmission })).toBeNull();

    await waitFor(() => {
      expect(create).toHaveBeenCalledTimes(1);
      expect(create).toHaveBeenCalledWith(
        {
          type: 'investment',
          assetName: '기업 A',
          occurredAt: '2026-08-03T09:30',
          action: 'interest',
          reasoning: '근거를 적는다.',
          emotion: undefined,
        },
        expect.stringMatching(/^[A-Za-z0-9][A-Za-z0-9._~-]{0,127}$/),
      );
    });
    await act(async () => resolveCreate!({ journalId: 'test/id' }));
    expect(screen.getByText('detail destination:REPLACE')).toBeInTheDocument();
    expect(buildAppJournalDetailPath('test/id')).toBe('/app/journal/test%2Fid');
  });

  it('preserves values and permits an explicit retry after test-port failure', async () => {
    const keys: string[] = [];
    const create = vi
      .fn<JournalCreatePort['create']>()
      .mockImplementationOnce((_command, key) => {
        keys.push(key);
        return Promise.reject(new JournalCreatePortError('network_error'));
      })
      .mockImplementationOnce((_command, key) => {
        keys.push(key);
        return Promise.resolve({ journalId: 'id' });
      });
    renderPage(buildAppJournalNewPath('investment'), 'ko', { create });
    fillInvestmentForm();
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(ko.app.journalNew.form.networkError),
    );
    expect(screen.getByLabelText('대상')).toHaveValue(' 기업 A ');
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    await waitFor(() => expect(create).toHaveBeenCalledTimes(2));
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
  });

  it('recovers a synchronous create throw into failure and retries the current command once', async () => {
    let createAttempts = 0;
    const submittedCommands: Parameters<JournalCreatePort['create']>[0][] = [];
    const create = vi.fn((command: Parameters<JournalCreatePort['create']>[0]) => {
      submittedCommands.push(command);
      createAttempts += 1;
      if (createAttempts === 1) throw new Error('synchronous create failure');
      return Promise.resolve({ journalId: 'retry/id' });
    });
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    renderPage(buildAppJournalNewPath('investment'), 'ko', { create });
    fillInvestmentForm();

    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('테스트 제출에 실패'));
    expect(create).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('대상')).toHaveValue(' 기업 A ');
    expect(screen.getByLabelText('대상')).toBeEnabled();
    expect(screen.getByRole('button', { name: ko.app.journalNew.typeChange.action })).toBeEnabled();
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    await waitFor(() => expect(screen.getByText('detail destination:REPLACE')).toBeInTheDocument());
    expect(create).toHaveBeenCalledTimes(2);
    expect(submittedCommands[1]).toEqual({
      type: 'investment',
      assetName: '기업 A',
      occurredAt: '2026-08-03T09:30',
      action: 'interest',
      reasoning: '근거를 적는다.',
      emotion: undefined,
    });
    expect(screen.getAllByText('detail destination:REPLACE')).toHaveLength(1);
    expect(buildAppJournalDetailPath('retry/id')).toBe('/app/journal/retry%2Fid');
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  describe('수정하지 않은 학습 초안을 저장하는 동안·실패 뒤의 이탈 보호', () => {
    const savedDraftHandoff: ReviewJournalHandoff = {
      kind: 'study',
      originalQuestion: '실적을 어떻게 복기할까?',
      returnTarget: '/app/ask?q=실적을+어떻게+복기할까?',
      learningDraft: {
        title: '실적을 어떻게 복기할까?',
        keyContent: '화면에 표시된 검토 안내',
        openQuestions: ['확인할 질문 하나'],
      },
    };

    function renderUneditedStudyDraft(create: JournalCreatePort['create']) {
      const [pathname, search = ''] = buildAppJournalNewPath('study').split('?');
      return render(
        <DataMemoryRouter
          initialEntries={[
            {
              pathname,
              search: search ? `?${search}` : '',
              state: { reviewHandoff: savedDraftHandoff },
            },
          ]}
        >
          <I18nProvider locale="ko">
            <Link to={APP_ROUTE_PATHS.journalList}>저널 목록으로 이동</Link>
            <Routes>
              <Route
                path={APP_ROUTE_PATHS.journalNew}
                element={<JournalNewPage createPort={{ create }} />}
              />
              <Route path={APP_ROUTE_PATHS.journalDetail} element={<DetailDestination />} />
              <Route path={APP_ROUTE_PATHS.journalList} element={<p>Journal destination</p>} />
            </Routes>
          </I18nProvider>
        </DataMemoryRouter>,
      );
    }
    const savingDialog = () =>
      screen.queryByRole('alertdialog', { name: ko.common.leaveGuard.saving.title });

    it('blocks navigation and unload with the saving copy while the save is pending, then lets the successful save finish', async () => {
      const pending = deferredResult();
      const create = vi.fn(() => pending.promise);
      renderUneditedStudyDraft(create);
      expect(leaveDialog()).toBeNull();

      fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));
      await waitFor(() => expect(create).toHaveBeenCalledTimes(1));

      fireEvent.click(screen.getByRole('link', { name: '저널 목록으로 이동' }));
      const dialog = await waitFor(() => {
        const found = savingDialog();
        expect(found).toBeInTheDocument();
        return found!;
      });
      expect(dialog).toHaveAccessibleDescription(ko.common.leaveGuard.saving.description);
      expect(screen.queryByText('Journal destination')).toBeNull();
      const unload = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(unload);
      expect(unload.defaultPrevented).toBe(true);

      fireEvent.click(
        within(dialog).getByRole('button', { name: ko.common.leaveGuard.saving.stay }),
      );
      await waitFor(() => expect(savingDialog()).toBeNull());
      expect(create).toHaveBeenCalledTimes(1);

      pending.resolve({ journalId: 'saved-study' });
      expect(await screen.findByTestId('detail-destination')).toBeInTheDocument();
      expect(leaveDialog()).toBeNull();
      expect(savingDialog()).toBeNull();
      const afterSuccess = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(afterSuccess);
      expect(afterSuccess.defaultPrevented).toBe(false);
    });

    it('keeps the entered draft and keeps navigation guarded after a failed save', async () => {
      const create = vi.fn(() => Promise.reject(new JournalCreatePortError('network_error')));
      renderUneditedStudyDraft(create);
      fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));
      await waitFor(() =>
        expect(screen.getByRole('alert')).toHaveTextContent(ko.app.journalNew.form.networkError),
      );
      const title = screen.getByLabelText('무엇을 배웠나요?');
      expect(title).toHaveValue(savedDraftHandoff.learningDraft!.title);

      fireEvent.click(screen.getByRole('link', { name: '저널 목록으로 이동' }));
      await waitFor(() => expect(leaveDialog()).toBeInTheDocument());
      expect(leaveDialog()).toHaveAccessibleDescription(ko.common.leaveGuard.description);
      stayInDraft();
      await waitFor(() => expect(leaveDialog()).toBeNull());
      expect(screen.getByLabelText('무엇을 배웠나요?')).toHaveValue(
        savedDraftHandoff.learningDraft!.title,
      );
      expect(create).toHaveBeenCalledTimes(1);
    });
  });

  it('maps a valid study submission to its exact discriminated command', async () => {
    const pending = deferredResult();
    const create = vi.fn(() => pending.promise);
    renderPage(buildAppJournalNewPath('study'), 'ko', { create });
    fillStudyForm();
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        {
          type: 'study',
          title: '공부 제목',
          occurredAt: '2026-08-03T09:30',
          keyContent: '핵심 내용',
          openQuestions: ['질문 하나', '질문 둘', '질문 하나'],
        },
        expect.stringMatching(/^[A-Za-z0-9][A-Za-z0-9._~-]{0,127}$/),
      ),
    );
  });

  it('disables every submit control and type-change action while an injected create is pending', () => {
    const pending = deferredResult();
    renderPage(buildAppJournalNewPath('investment'), 'ko', { create: () => pending.promise });
    fillInvestmentForm();
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));

    expect(screen.getByRole('status')).toHaveTextContent('테스트 제출 중');
    expect(screen.getByLabelText('대상')).toBeDisabled();
    expect(screen.getByLabelText('관심')).toBeDisabled();
    expect(screen.getByLabelText('왜 그렇게 판단했나요?')).toBeDisabled();
    expect(
      screen.getByRole('button', { name: ko.app.journalNew.typeChange.action }),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: '테스트 제출 중' })).toBeDisabled();
  });

  it('clears create failure on edit and retries the current input', async () => {
    const keys: string[] = [];
    const create = vi
      .fn<JournalCreatePort['create']>()
      .mockImplementationOnce((_command, key) => {
        keys.push(key);
        return Promise.reject(new Error('expected'));
      })
      .mockImplementationOnce((_command, key) => {
        keys.push(key);
        return Promise.resolve({ journalId: 'created' });
      });
    renderPage(buildAppJournalNewPath('investment'), 'ko', { create });
    fillInvestmentForm();
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText('왜 그렇게 판단했나요?'), {
      target: { value: ' 수정한 근거 ' },
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));

    await waitFor(() => expect(create).toHaveBeenCalledTimes(2));
    expect(create.mock.calls[1][0]).toMatchObject({ reasoning: '수정한 근거' });
    expect(keys).toHaveLength(2);
    expect(keys[1]).not.toBe(keys[0]);
  });

  it('keeps a conflicting key for retry, hides new submission, and rotates only for an edited payload', async () => {
    const keys: string[] = [];
    const create = vi
      .fn<JournalCreatePort['create']>()
      .mockImplementationOnce((_command, key) => {
        keys.push(key);
        return Promise.reject(new JournalCreatePortError('idempotency_conflict'));
      })
      .mockImplementationOnce((_command, key) => {
        keys.push(key);
        return Promise.reject(new JournalCreatePortError('idempotency_conflict'));
      })
      .mockImplementationOnce((_command, key) => {
        keys.push(key);
        return Promise.resolve({ journalId: 'created-with-new-key' });
      });
    renderPage(buildAppJournalNewPath('investment'), 'ko', { create });
    fillInvestmentForm();
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        ko.app.journalNew.form.idempotencyConflict,
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    await waitFor(() => expect(create).toHaveBeenCalledTimes(2));
    expect(keys[1]).toBe(keys[0]);
    expect(screen.queryByRole('button', { name: ko.app.journalNew.form.newSubmission })).toBeNull();
    fireEvent.change(screen.getByLabelText('왜 그렇게 판단했나요?'), {
      target: { value: ' 409 이후 수정한 근거 ' },
    });
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));

    await waitFor(() => expect(screen.getByText('detail destination:REPLACE')).toBeInTheDocument());
    expect(create).toHaveBeenCalledTimes(3);
    expect(keys).toHaveLength(3);
    expect(keys[2]).not.toBe(keys[0]);
  });

  describe('새로 시작은 저장 결과가 불확실한 실패에만 보인다', () => {
    const newSubmissionButton = () =>
      screen.queryByRole('button', { name: ko.app.journalNew.form.newSubmission });

    it.each([
      ['400', 400],
      ['409', 409],
      ['401', 401],
      ['403', 403],
    ])('hides new submission after a certain %s rejection', async (_label, status) => {
      const { port, fetchMock } = failingHttpPort(() => new Response(null, { status }));
      renderPage(buildAppJournalNewPath('investment'), 'ko', port);
      fillInvestmentForm();
      fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));

      await screen.findByRole('alert');
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(newSubmissionButton()).toBeNull();
    });

    it.each([
      [
        'network error',
        () => {
          throw new TypeError('Response lost');
        },
      ],
      ['5xx save-unconfirmed', () => new Response(null, { status: 500 })],
      ['unreadable 201 result', () => new Response('unreadable response', { status: 201 })],
    ])(
      'shows new submission and opens its confirm dialog after an uncertain %s',
      async (_label, respond) => {
        const { port } = failingHttpPort(respond);
        renderPage(buildAppJournalNewPath('investment'), 'ko', port);
        fillInvestmentForm();
        fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));

        await screen.findByRole('alert');
        fireEvent.click(screen.getByRole('button', { name: ko.app.journalNew.form.newSubmission }));
        const confirm = screen.getByRole('dialog', {
          name: ko.app.journalNew.form.newSubmissionConfirmTitle,
        });
        expect(confirm).toHaveAccessibleDescription(ko.app.journalNew.form.newSubmissionConfirm);
        fireEvent.click(
          within(confirm).getByRole('button', { name: ko.app.journalNew.form.newSubmissionKeep }),
        );
        expect(
          screen.queryByRole('dialog', { name: ko.app.journalNew.form.newSubmissionConfirmTitle }),
        ).toBeNull();
        expect(newSubmissionButton()).toBeEnabled();
      },
    );
  });

  it('shows a safe correction message for a backend 400 request rejection', async () => {
    const create = vi
      .fn<JournalCreatePort['create']>()
      .mockRejectedValueOnce(new JournalCreatePortError('invalid_request'));
    renderPage(buildAppJournalNewPath('investment'), 'ko', { create });
    fillInvestmentForm();
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(ko.app.journalNew.form.invalidRequest),
    );
    expect(screen.getByLabelText('대상')).toHaveValue(' 기업 A ');
    expect(screen.queryByText('private backend detail')).not.toBeInTheDocument();
  });

  it('does not call the port when retry validation finds an edited invalid form', async () => {
    const create = vi.fn().mockRejectedValueOnce(new Error('expected'));
    renderPage(buildAppJournalNewPath('investment'), 'ko', { create });
    fillInvestmentForm();
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText('대상'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));

    expect(create).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByLabelText('대상')).toHaveFocus());
  });

  it('blocks type-change navigation without opening the leave confirmation while submitting', () => {
    const pending = deferredResult();
    renderPage(buildAppJournalNewPath('investment'), 'ko', { create: () => pending.promise });
    fillInvestmentForm();
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));
    fireEvent.click(screen.getByRole('button', { name: ko.app.journalNew.typeChange.action }));
    expect(screen.getByRole('button', { name: '취소' })).toBeDisabled();

    expect(leaveDialog()).toBeNull();
    expect(screen.getByRole('heading', { name: ko.app.journalNew.investment })).toBeInTheDocument();
  });

  it('treats blank result IDs as an invalid response without navigation', async () => {
    renderPage(buildAppJournalNewPath('investment'), 'ko', {
      create: () => Promise.resolve({ journalId: '   ' }),
    });
    fillInvestmentForm();
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(ko.app.journalNew.form.invalidResult),
    );
    expect(screen.queryByText('detail destination')).not.toBeInTheDocument();
  });

  it('ignores resolve and reject results after unmount', async () => {
    const pending = deferredResult();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const page = renderPage(buildAppJournalNewPath('investment'), 'ko', {
      create: () => pending.promise,
    });
    fillInvestmentForm();
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));
    page.unmount();

    await act(async () => pending.resolve({ journalId: 'after-unmount' }));
    const rejected = deferredResult();
    const rejectedPage = renderPage(buildAppJournalNewPath('investment'), 'ko', {
      create: () => rejected.promise,
    });
    fillInvestmentForm();
    fireEvent.click(screen.getByRole('button', { name: '테스트 제출' }));
    rejectedPage.unmount();
    await act(async () => rejected.reject(new Error('after-unmount')));
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('submits with Enter and works under StrictMode after its lifecycle rehearsal', async () => {
    renderPage(
      buildAppJournalNewPath('investment'),
      'ko',
      { create: () => Promise.resolve({ journalId: 'strict-id' }) },
      true,
    );
    fillInvestmentForm();
    fireEvent.submit(screen.getByRole('button', { name: '테스트 제출' }).closest('form')!);

    await waitFor(() => expect(screen.getByText('detail destination:REPLACE')).toBeInTheDocument());
  });

  it('uses explicit English test-flow labels and accessible pending status', () => {
    const pending = deferredResult();
    renderPage(buildAppJournalNewPath('investment'), 'en', { create: () => pending.promise });
    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Asset' } });
    fireEvent.click(screen.getByLabelText('Interested'));
    fireEvent.change(screen.getByLabelText('Why did you make that judgment?'), {
      target: { value: 'Reason' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Recorded at Change' }));
    fireEvent.change(screen.getByLabelText('Recorded at'), {
      target: { value: '2026-08-03T09:30' },
    });
    fireEvent.click(screen.getByRole('button', { name: en.app.journalNew.form.submitTest }));

    expect(screen.getByRole('status')).toHaveTextContent(en.app.journalNew.form.submitting);
  });
});
