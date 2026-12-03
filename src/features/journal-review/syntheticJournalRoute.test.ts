import { describe, expect, it } from 'vitest';
import { isSyntheticJournalRoute } from './syntheticJournalRoute';

describe('synthetic journal read route boundary', () => {
  it.each(['/finance/journals?limit=20', '/finance/journals/id', '/api/finance/journals?limit=20', '/api/finance/journals/id'])(
    'accepts the supported relative route %s', (path) => expect(isSyntheticJournalRoute(path)).toBe(true),
  );
  it.each(['/api/finance/journals-extra', '/finance/journals-other', '/api/finance/users', '/finance/journals/../users', '/api/finance/journals/%2e%2e/users', 'https://example.test/api/finance/journals', '//example.test/finance/journals', '/API/finance/journals', new URL('https://example.test/finance/journals')])(
    'rejects another route or non-string input', (path) => expect(isSyntheticJournalRoute(path)).toBe(false),
  );
});
