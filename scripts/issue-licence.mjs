#!/usr/bin/env node
/**
 * Issues licence keys by hand: to one customer, or to every customer with access or with vested releases, lapsed ones
 * included. The site issues each customer one key and no more, so this is for the two cases it does not cover:
 *
 *   - Tenantry Pro stops embedding the public key that the licences were signed for (its signing key leaked:
 *     tenantry-pro/RELEASE-CHECKLIST.md, "If an account or key is lost"). Put the new private key in the environment, and
 *     run it with --all before the release that refuses the old one.
 *   - PROVISIONING_MODE is manual, and the operator was alerted that a customer waits for a key.
 *
 *   node --env-file=<env file> scripts/issue-licence.mjs <ctm_…|customer email|--all> [--write]
 *
 * It prints what it would do, and writes only with --write. A customer who has a licence signed by this key is left out,
 * so it can be run again after a failure. Each licence is a new row: the customer's Access page shows every key they have,
 * newest first, since the versions they have vested may know only an earlier one.
 *
 * It reads LICENCE_SIGNING_PRIVATE_KEY, NEXT_PUBLIC_PADDLE_ENV, NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY,
 * and refuses a signing key that the environment's server would refuse.
 */
import { createPrivateKey, createPublicKey } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { licenceKeyId, signLicence } from '../src/server/integrations/licensing/licence-token.mjs';
import { licencesDue } from './licences-due.mjs';
import { PRODUCTION_LICENCE_PUBLIC_KEY, PRODUCTION_SUPABASE_URL } from './production-environment.mjs';

/** How many rows one read asks for: no more than the API's row limit (1,000 unless a project changes it). */
const PAGE = 500;

function fail(message) {
  console.error(message);
  process.exit(1);
}

const args = process.argv.slice(2);
const write = args.includes('--write');
const [who, ...extra] = args.filter((arg) => arg !== '--write');
if (!who || extra.length > 0 || (who.startsWith('--') && who !== '--all')) {
  fail('Usage: node --env-file=<env file> scripts/issue-licence.mjs <ctm_…|customer email|--all> [--write]');
}

const { LICENCE_SIGNING_PRIVATE_KEY, NEXT_PUBLIC_PADDLE_ENV, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } =
  process.env;
if (!NEXT_PUBLIC_SUPABASE_URL || !URL.canParse(NEXT_PUBLIC_SUPABASE_URL)) {
  fail('Refusing: NEXT_PUBLIC_SUPABASE_URL is not set.');
}
if (!SUPABASE_SERVICE_ROLE_KEY) fail('Refusing: SUPABASE_SERVICE_ROLE_KEY is not set.');

const production = NEXT_PUBLIC_PADDLE_ENV === 'production';
if (production !== (new URL(NEXT_PUBLIC_SUPABASE_URL).origin === PRODUCTION_SUPABASE_URL)) {
  fail('Refusing: NEXT_PUBLIC_PADDLE_ENV and NEXT_PUBLIC_SUPABASE_URL are not of the same environment.');
}

const key = signingKey();
const publicKey = createPublicKey(key).export({ type: 'spki', format: 'der' }).toString('base64');
if (production !== (publicKey === PRODUCTION_LICENCE_PUBLIC_KEY)) {
  fail(
    production
      ? "Refusing: LICENCE_SIGNING_PRIVATE_KEY is not production's key (scripts/production-environment.mjs)."
      : "Refusing: LICENCE_SIGNING_PRIVATE_KEY is production's key, and this is another environment.",
  );
}

const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const customerIds = who === '--all' ? await everyone() : [await one(who)];
const licences = await readAll(() => db.from('licences').select('id,customer_id,jwt'));
const due = licencesDue(customerIds, licences, licenceKeyId(key));

console.log(`${new URL(NEXT_PUBLIC_SUPABASE_URL).host}, signing with key ${licenceKeyId(key)}`);
console.log(`${customerIds.length} customer(s), of whom ${due.length} have no licence signed by this key.`);
for (const customerId of due) {
  if (write)
    await query(db.from('licences').insert({ customer_id: customerId, jwt: signLicence({ customerId }, key) }));
  console.log(`${write ? 'Issued a licence to' : 'Would issue a licence to'} ${customerId}`);
}
if (due.length > 0) {
  console.log(
    write
      ? 'Tell them: the site sends no email about it. The key is on their Access page, /dashboard/pro.'
      : 'Nothing was written. Run it again with --write to issue them.',
  );
}

function signingKey() {
  let parsed;
  try {
    parsed = createPrivateKey(LICENCE_SIGNING_PRIVATE_KEY ?? '');
  } catch {
    fail('Refusing: LICENCE_SIGNING_PRIVATE_KEY is not set, or is not a PKCS#8 private key (PEM).');
  }
  if (parsed.asymmetricKeyDetails?.namedCurve !== 'prime256v1') {
    fail('Refusing: LICENCE_SIGNING_PRIVATE_KEY is not a P-256 key.');
  }
  return parsed;
}

async function query(promise) {
  const { data, error } = await promise;
  if (error) fail(`The database refused: ${error.message}`);
  return data;
}

// Every row of a table, a page at a time in the order of its id, as one read returns no more than the API's row limit.
async function readAll(select, order = 'id') {
  const rows = [];
  for (;;) {
    const page = await query(
      select()
        .order(order)
        .range(rows.length, rows.length + PAGE - 1),
    );
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

/** Customers with access, or with a confirmed vested-through date. */
async function everyone() {
  const active = await readAll(
    () => db.from('active_subscriptions').select('customer_id').neq('access_status', 'lapsed'),
    'customer_id',
  );
  const vested = await readAll(() => db.from('vested_entitlements').select('id,customer_id').eq('status', 'confirmed'));
  return [...new Set([...active, ...vested].map((row) => row.customer_id))];
}

async function one(name) {
  const column = name.startsWith('ctm_') ? 'customer_id' : 'email';
  const value = column === 'email' ? name.trim().toLowerCase() : name;
  const customer = await query(db.from('customers').select('customer_id').eq(column, value).maybeSingle());
  return customer?.customer_id ?? fail(`No customer has the ${column === 'email' ? 'email' : 'id'} ${value}.`);
}
