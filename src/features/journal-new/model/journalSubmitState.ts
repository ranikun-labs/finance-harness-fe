import type { JournalCreateErrorCode } from '@/features/journal-new/model/journalCreatePort';

/**
 * 저장 실패 문구 키. 4xx 거절만 "저장되지 않음"을 말하고, 5xx·네트워크·응답 해석 실패는 결과 불명확으로 보인다.
 * 테스트 제출 흐름은 저장을 말하지 않으므로 `failed`를 쓴다.
 */
export function submitFailureCopyKey(
  error: JournalCreateErrorCode,
  mode: 'test' | 'production',
):
  | 'app.journalNew.form.invalidResult'
  | 'app.journalNew.form.invalidRequest'
  | 'app.journalNew.form.idempotencyConflict'
  | 'app.journalNew.form.networkError'
  | 'app.journalNew.form.saveUnconfirmed'
  | 'app.journalNew.form.saveFailed'
  | 'app.journalNew.form.failed' {
  switch (error) {
    case 'invalid_result':
      return 'app.journalNew.form.invalidResult';
    case 'invalid_request':
      return 'app.journalNew.form.invalidRequest';
    case 'idempotency_conflict':
      return 'app.journalNew.form.idempotencyConflict';
    case 'network_error':
      return 'app.journalNew.form.networkError';
    case 'save_unconfirmed':
      return mode === 'production'
        ? 'app.journalNew.form.saveUnconfirmed'
        : 'app.journalNew.form.failed';
    case 'create_failed':
      return mode === 'production'
        ? 'app.journalNew.form.saveFailed'
        : 'app.journalNew.form.failed';
  }
}

/**
 * 저장 결과가 불확실한 실패인지 판단한다. 네트워크 실패·5xx(커밋 후 응답 유실 가능)·읽을 수 없는 201 응답만 해당한다.
 * 400·409·기타 4xx는 저장되지 않았다고 확정할 수 있으므로 "새로 시작" 동작을 열지 않는다.
 */
export function isSaveOutcomeUncertain(error: JournalCreateErrorCode): boolean {
  switch (error) {
    case 'network_error':
    case 'save_unconfirmed':
    case 'invalid_result':
      return true;
    case 'invalid_request':
    case 'idempotency_conflict':
    case 'create_failed':
      return false;
  }
}

export type JournalSubmitState =
  | { status: 'idle' }
  | { status: 'submitting' }
  | { status: 'failed'; error: JournalCreateErrorCode }
  | { status: 'succeeded'; journalId: string };

export type JournalSubmitEvent =
  | { type: 'submitStarted' }
  | { type: 'submitSucceeded'; journalId: string }
  | { type: 'submitFailed'; error: JournalCreateErrorCode }
  | { type: 'formEdited' }
  | { type: 'newSubmission' };

export const initialJournalSubmitState: JournalSubmitState = { status: 'idle' };

export function journalSubmitReducer(
  state: JournalSubmitState,
  event: JournalSubmitEvent,
): JournalSubmitState {
  switch (event.type) {
    case 'submitStarted':
      return state.status === 'idle' || state.status === 'failed'
        ? { status: 'submitting' }
        : state;
    case 'submitSucceeded':
      return state.status === 'submitting'
        ? { status: 'succeeded', journalId: event.journalId }
        : state;
    case 'submitFailed':
      return state.status === 'submitting' ? { status: 'failed', error: event.error } : state;
    case 'formEdited':
      return state.status === 'failed' ? initialJournalSubmitState : state;
    case 'newSubmission':
      return state.status === 'idle' || state.status === 'failed' ? { status: 'idle' } : state;
  }
}
