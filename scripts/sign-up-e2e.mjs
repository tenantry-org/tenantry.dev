// Tests against the local stack's Supabase Auth (`supabase start`) that a password set before an address was confirmed
// opens nothing once it is: a stranger signs up with the owner's address and a password of their own, and the owner then
// proves the address, by signing up themselves or by asking for a reset link. Auth keeps the first password; the
// database drops it (20261231120000_password_after_confirmation.sql).
//
//   eval "$(supabase status -o env)"
//   API_URL="$API_URL" ANON_KEY="$ANON_KEY" SERVICE_ROLE_KEY="$SERVICE_ROLE_KEY" MAILPIT_URL="$MAILPIT_URL" node scripts/sign-up-e2e.mjs
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const { API_URL, ANON_KEY, SERVICE_ROLE_KEY, MAILPIT_URL } = process.env;
if (!API_URL || !ANON_KEY || !SERVICE_ROLE_KEY || !MAILPIT_URL) {
  console.error('Set API_URL, ANON_KEY, SERVICE_ROLE_KEY and MAILPIT_URL (supabase status -o env).');
  process.exit(1);
}

const options = { auth: { persistSession: false, autoRefreshToken: false } };
const anyone = () => createClient(API_URL, ANON_KEY, options);
const admin = createClient(API_URL, SERVICE_ROLE_KEY, options);
/** A password of its own for each use, with every kind of character Auth may ask for. */
const newPassword = () => `${randomUUID()}aA1!`;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let failed = false;
function check(what, passed, detail) {
  console.log(`${passed ? 'ok' : 'NOT OK'} - ${what}${passed ? '' : `: ${detail}`}`);
  failed ||= !passed;
}

async function json(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json();
}

/** The session the newest email's link starts, as following it in a browser does. */
async function openNewestLink(email, emails) {
  const search = `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`;
  let messages = [];
  for (let attempt = 0; attempt < 50 && messages.length < emails; attempt++) {
    await pause(200);
    ({ messages } = await json(search));
  }
  const { Text } = await json(`${MAILPIT_URL}/api/v1/message/${messages[0].ID}`);
  const response = await fetch(Text.match(/https?:\/\/\S*\/verify[^\s)]*/)[0], { redirect: 'manual' });
  const tokens = new URLSearchParams(new URL(response.headers.get('location')).hash.slice(1));
  const client = anyone();
  const { error } = await client.auth.setSession({
    access_token: tokens.get('access_token'),
    refresh_token: tokens.get('refresh_token'),
  });
  if (error) throw error;
  return client;
}

const logIn = async (email, password) => (await anyone().auth.signInWithPassword({ email, password })).error?.code;

const PROOFS = {
  'signing up': (email) => anyone().auth.signUp({ email, password: newPassword() }),
  'asking for a reset link': (email) => anyone().auth.resetPasswordForEmail(email),
};

for (const [proof, prove] of Object.entries(PROOFS)) {
  const email = `sign-up-e2e-${process.pid}-${proof.length}@example.com`;
  const strangers = newPassword();
  const owners = newPassword();
  const { data, error } = await anyone().auth.signUp({ email, password: strangers });
  if (error) throw error;
  try {
    await pause(1500); // Auth's max_frequency between two emails to one address
    const asked = await prove(email);
    if (asked.error) throw asked.error;
    const owner = await openNewestLink(email, 2);

    const stranger = await logIn(email, strangers);
    check(
      `the owner confirms by ${proof}: the stranger's password is refused`,
      stranger === 'invalid_credentials',
      stranger ?? 'it logs in',
    );

    const update = await owner.auth.updateUser({ password: owners });
    check('the owner chooses a password in that session', !update.error, update.error?.message);
    const login = await logIn(email, owners);
    check('and logs in with it', login === undefined, login);
  } finally {
    await admin.auth.admin.deleteUser(data.user.id);
  }
}

process.exit(failed ? 1 : 0);
