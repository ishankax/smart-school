// docs/openapi.yaml must list every route in api/worker/src (backend-changes B10).
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';

test('openapi.yaml matches the routes', () => {
  execFileSync(process.execPath, [new URL('../scripts/openapi.mjs', import.meta.url).pathname, '--check'], { stdio: 'pipe' });
});
