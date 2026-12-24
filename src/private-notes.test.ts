import { execFileSync } from 'child_process';
import { expect, it } from 'vitest';

// The maintainers' runbooks and plans are private, so a public file that sends the reader to one sends them nowhere.
const PRIVATE_NOTES = ['LAUNCH' + '-SETUP', 'plans-and' + '-investigations'];
// An applied migration never changes, its comments included.
const APPLIED = 'supabase/migrations/20261005140000_test_customers.sql';

it('points at no private note', () => {
  const patterns = PRIVATE_NOTES.flatMap((name) => ['-e', name]);
  // git grep exits with 1 when it finds nothing.
  const search = () => execFileSync('git', ['grep', '-l', ...patterns, '--', '.', `:!${APPLIED}`], { stdio: 'pipe' });

  expect(search).toThrow(expect.objectContaining({ status: 1 }));
});
