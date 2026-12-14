import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://attendly_test:attendly_test@localhost:5433/attendly_test?schema=public');
if (url.protocol !== 'postgresql:' || url.pathname.slice(1) !== 'attendly_test' || !url.hostname || !url.port) {
  throw new Error('Refusing reset: TEST_DATABASE_URL must point to an explicit PostgreSQL database named attendly_test.');
}
const command = fileURLToPath(new URL('../node_modules/.bin/prisma' + (process.platform === 'win32' ? '.cmd' : ''), import.meta.url));
const result = spawnSync(command, ['migrate', 'reset', '--force', '--skip-seed', '--skip-generate'], {
  cwd: new URL('../', import.meta.url), stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, DATABASE_URL: url.toString() },
});
if (result.error) throw result.error;
process.exit(result.status ?? 1);
