import { describe, expect, it } from 'vitest';

import {
  initialJournalSubmitState,
  isSaveOutcomeUncertain,
  submitFailureCopyKey,
  journalSubmitReducer,
} from '@/features/journal-new/model/journalSubmitState';

describe('journal submit state', () => {
  it('moves through submit, failure, edit, and success without mutating prior state', () => {
    const submitting = journalSubmitReducer(initialJournalSubmitState, { type: 'submitStarted' });
    const failed = journalSubmitReducer(submitting, {
      type: 'submitFailed',
      error: 'create_failed',
    });
    const idle = journalSubmitReducer(failed, { type: 'formEdited' });
    const retrying = journalSubmitReducer(idle, { type: 'submitStarted' });
    const succeeded = journalSubmitReducer(retrying, {
      type: 'submitSucceeded',
      journalId: 'created-id',
    });

    expect(initialJournalSubmitState).toEqual({ status: 'idle' });
    expect(submitting).toEqual({ status: 'submitting' });
    expect(failed).toEqual({ status: 'failed', error: 'create_failed' });
    expect(idle).toEqual({ status: 'idle' });
    expect(succeeded).toEqual({ status: 'succeeded', journalId: 'created-id' });
  });

  it('does not corrupt state for events that are disallowed in the current state', () => {
    expect(
      journalSubmitReducer(initialJournalSubmitState, { type: 'submitSucceeded', journalId: 'x' }),
    ).toBe(initialJournalSubmitState);
    const submitting = journalSubmitReducer(initialJournalSubmitState, { type: 'submitStarted' });
    expect(journalSubmitReducer(submitting, { type: 'formEdited' })).toBe(submitting);
    expect(journalSubmitReducer(submitting, { type: 'submitStarted' })).toBe(submitting);
    expect(
      journalSubmitReducer(
        journalSubmitReducer(submitting, { type: 'submitSucceeded', journalId: 'id' }),
        { type: 'submitFailed', error: 'create_failed' },
      ),
    ).toEqual({ status: 'succeeded', journalId: 'id' });
  });

  it('retains invalid-result failure as a generic application error code', () => {
    const submitting = journalSubmitReducer(initialJournalSubmitState, { type: 'submitStarted' });
    expect(
      journalSubmitReducer(submitting, { type: 'submitFailed', error: 'invalid_result' }),
    ).toEqual({
      status: 'failed',
      error: 'invalid_result',
    });
  });

  it('resets an explicit new submission only when no request is in flight or completed', () => {
    const submitting = journalSubmitReducer(initialJournalSubmitState, { type: 'submitStarted' });
    const failed = journalSubmitReducer(submitting, {
      type: 'submitFailed',
      error: 'network_error',
    });
    expect(journalSubmitReducer(failed, { type: 'newSubmission' })).toEqual({ status: 'idle' });
    expect(journalSubmitReducer(initialJournalSubmitState, { type: 'newSubmission' })).toEqual({
      status: 'idle',
    });
    expect(journalSubmitReducer(submitting, { type: 'newSubmission' })).toBe(submitting);
    const succeeded = journalSubmitReducer(submitting, {
      type: 'submitSucceeded',
      journalId: 'saved',
    });
    expect(journalSubmitReducer(succeeded, { type: 'newSubmission' })).toBe(succeeded);
  });
});

describe('submitFailureCopyKey', () => {
  it('uses the unconfirmed copy for 5xx in production, and the refusal copy only for 4xx', () => {
    expect(submitFailureCopyKey('save_unconfirmed', 'production')).toBe(
      'app.journalNew.form.saveUnconfirmed',
    );
    expect(submitFailureCopyKey('create_failed', 'production')).toBe(
      'app.journalNew.form.saveFailed',
    );
  });

  it('keeps the test flow from claiming a save in either case', () => {
    expect(submitFailureCopyKey('save_unconfirmed', 'test')).toBe('app.journalNew.form.failed');
    expect(submitFailureCopyKey('create_failed', 'test')).toBe('app.journalNew.form.failed');
  });

  it('keeps the existing copy for input, conflict, network, and invalid-result errors', () => {
    expect(submitFailureCopyKey('invalid_result', 'production')).toBe(
      'app.journalNew.form.invalidResult',
    );
    expect(submitFailureCopyKey('invalid_request', 'production')).toBe(
      'app.journalNew.form.invalidRequest',
    );
    expect(submitFailureCopyKey('idempotency_conflict', 'production')).toBe(
      'app.journalNew.form.idempotencyConflict',
    );
    expect(submitFailureCopyKey('network_error', 'production')).toBe(
      'app.journalNew.form.networkError',
    );
  });

  it('treats only network, 5xx-unconfirmed, and unreadable-result errors as uncertain saves', () => {
    expect(isSaveOutcomeUncertain('network_error')).toBe(true);
    expect(isSaveOutcomeUncertain('save_unconfirmed')).toBe(true);
    expect(isSaveOutcomeUncertain('invalid_result')).toBe(true);
    // 400, 409, and other 4xx rejections are certain non-saves: no new-submission action.
    expect(isSaveOutcomeUncertain('invalid_request')).toBe(false);
    expect(isSaveOutcomeUncertain('idempotency_conflict')).toBe(false);
    expect(isSaveOutcomeUncertain('create_failed')).toBe(false);
  });
});
