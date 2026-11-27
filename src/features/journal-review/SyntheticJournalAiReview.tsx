import { useEffect, useRef, useState } from 'react';

type Review = {
  summary: string;
  observations: string[];
  assumptions: string[];
  nextChecks: string[];
  evidenceNote: string;
};

function parseReview(value: unknown): Review {
  if (!value || typeof value !== 'object') throw new Error('invalid');
  const data = value as Record<string, unknown>;
  const text = (x: unknown): x is string =>
    typeof x === 'string' && x.trim().length > 0 && x.length <= 2000;
  const items = (x: unknown): x is string[] => Array.isArray(x) && x.length > 0 && x.every(text);
  if (
    !text(data.summary) ||
    !text(data.evidenceNote) ||
    !items(data.observations) ||
    !items(data.assumptions) ||
    !items(data.nextChecks)
  )
    throw new Error('invalid');
  return data as Review;
}

/** Local synthetic exercise only; production bundles never enable this surface. */
export function SyntheticJournalAiReview({
  journalId,
  revision,
}: {
  journalId: string;
  revision: number;
}) {
  return (
    <SelectedJournalReview
      key={JSON.stringify([journalId, revision])}
      journalId={journalId}
      revision={revision}
    />
  );
}

function SelectedJournalReview({ journalId, revision }: { journalId: string; revision: number }) {
  const identity = JSON.stringify([journalId, revision]);
  const [view, setView] = useState<{
    identity: string;
    result: Review | null;
    status: 'idle' | 'loading' | 'error';
  }>({ identity, result: null, status: 'idle' });
  const result = view.identity === identity ? view.result : null;
  const status = view.identity === identity ? view.status : 'idle';
  const generation = useRef(0);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    generation.current += 1;
    controller.current?.abort();
    return () => {
      generation.current += 1;
      controller.current?.abort();
    };
  }, [journalId, revision]);

  async function review() {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    const request = ++generation.current;
    setView({ identity, result: null, status: 'loading' });
    try {
      const token = sessionStorage.getItem('syntheticJournalReviewToken');
      const response = await fetch(
        `/finance/journals/${encodeURIComponent(journalId)}/synthetic-ai-review`,
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token ?? ''}`,
            'X-Synthetic-Journal-Revision': String(revision),
          },
          cache: 'no-store',
          signal: abort.signal,
        },
      );
      if (!response.ok) throw new Error('unavailable');
      const body = parseReview(await response.json());
      if (request !== generation.current || abort.signal.aborted) return;
      setView({ identity, result: body, status: 'idle' });
    } catch {
      if (request !== generation.current || abort.signal.aborted) return;
      setView({ identity, result: null, status: 'error' });
    }
  }

  return (
    <section
      className="space-y-3 rounded-2xl border p-5"
      aria-labelledby="synthetic-ai-review-title"
    >
      <h2 id="synthetic-ai-review-title" className="text-lg font-bold">
        AI 복기
      </h2>
      <p className="text-sm">선택한 기록을 바탕으로 복기합니다. 결과는 저장되지 않습니다.</p>
      <button
        type="button"
        className="min-h-11 rounded-md border px-4 font-medium"
        onClick={review}
        disabled={status === 'loading'}
      >
        {status === 'loading' ? '복기 중…' : 'AI 복기 시작'}
      </button>
      {status === 'error' && <p role="alert">복기를 불러오지 못했습니다. 다시 시도해 주세요.</p>}
      {result && (
        <div className="space-y-4" aria-live="polite">
          <div>
            <h3 className="font-semibold">기록된 사실</h3>
            <p>{result.summary}</p>
          </div>
          <div>
            <h3 className="font-semibold">사용자 판단</h3>
            {result.observations.map((x, i) => (
              <p key={i}>{x}</p>
            ))}
          </div>
          <div>
            <h3 className="font-semibold">확인되지 않은 가정</h3>
            {result.assumptions.map((x, i) => (
              <p key={i}>{x}</p>
            ))}
          </div>
          <div>
            <h3 className="font-semibold">누락 근거와 복기 질문</h3>
            {result.nextChecks.map((x, i) => (
              <p key={i}>{x}</p>
            ))}
          </div>
          <div>
            <h3 className="font-semibold">출처</h3>
            <p>{result.evidenceNote}</p>
          </div>
        </div>
      )}
    </section>
  );
}
