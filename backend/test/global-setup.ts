import { config } from 'dotenv';
import { resolve } from 'node:path';

/**
 * Refuses to run the E2E suite against anything but a local or explicitly flagged database.
 *
 * E2E specs here load the whole AppModule and hit a real Supabase project, so without this
 * check the suite runs against whatever `.env.<NODE_ENV>` points at. The failure it prevents
 * is not subtle: a suite that registers users and deletes rows in afterAll, aimed at real
 * data. It is the cheapest safeguard in the project and the one most reliably deferred.
 *
 * On the NODE_ENV check specifically: Jest already defaults NODE_ENV to "test" when it is
 * unset, so that branch does not fire on a bare `jest` invocation — verified 2026-08-05.
 * It exists to catch an *explicitly wrong* value (`NODE_ENV=production npm run test:e2e`
 * is refused), which is the case Jest's default cannot help with.
 */

const ALLOW_REMOTE_FLAG = 'E2E_ALLOW_REMOTE_SUPABASE';
const ALLOW_REMOTE_VALUE = 'yes-i-accept-data-loss';

function isLocalHost(host: string): boolean {
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

export default function globalSetup(): void {
  const nodeEnv = process.env.NODE_ENV;

  if (nodeEnv !== 'test') {
    throw new Error(
      `E2E refused to start: NODE_ENV is "${nodeEnv ?? 'unset'}", expected "test".\n` +
        'Run the suite via `npm run test:e2e`, which sets it. Without NODE_ENV=test the ' +
        'app loads .env.development and the tests hit the development database.',
    );
  }

  // Load the same file the application would, so this check sees the real target.
  config({ path: resolve(__dirname, `../../.env.${nodeEnv}`) });

  const supabaseUrl = process.env.SUPABASE_URL;
  if (!supabaseUrl) {
    throw new Error(
      'E2E refused to start: SUPABASE_URL is not set. Expected it in .env.test — ' +
        'a missing value must fail loudly, not fall through to a default.',
    );
  }

  let host: string;
  try {
    host = new URL(supabaseUrl).hostname;
  } catch {
    throw new Error(
      `E2E refused to start: SUPABASE_URL is not a valid URL ("${supabaseUrl}").`,
    );
  }

  if (isLocalHost(host)) return;

  if (process.env[ALLOW_REMOTE_FLAG] === ALLOW_REMOTE_VALUE) {
    console.warn(
      `\n⚠️  E2E is running against the REMOTE Supabase project at ${host}.\n` +
        `   ${ALLOW_REMOTE_FLAG} is set, so this was deliberate. These tests write and ` +
        'delete data.\n',
    );
    return;
  }

  throw new Error(
    `E2E refused to start: SUPABASE_URL points at "${host}", which is not local.\n\n` +
      'Point .env.test at a local stack (`supabase start`) or a dedicated test project.\n' +
      `If a remote target really is intended, set ${ALLOW_REMOTE_FLAG}=${ALLOW_REMOTE_VALUE}.\n` +
      'The flag is deliberately awkward: these tests create and delete rows.',
  );
}
