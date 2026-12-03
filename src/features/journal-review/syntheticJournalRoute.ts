/** Only the two supported same-origin Journal API prefixes may receive the synthetic token. */
export function isSyntheticJournalRoute(input: unknown): input is string {
  if (typeof input !== 'string' || !/^\/(?:api\/)?finance\/journals(?:[/?]|$)/.test(input)) return false;
  const path = input.split('?')[0];
  return !/[\\;%#]|\/\//.test(path) && !path.split('/').some((segment) => segment === '.' || segment === '..');
}
