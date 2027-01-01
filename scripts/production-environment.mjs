/**
 * What identifies production, for the checks that keep production on its own database and everything else off it: the
 * server's configuration (src/server/config/server-config.ts) and the operator scripts that write to a database
 * (scripts/rehearse.mjs, scripts/issue-licence.mjs).
 */

/** Production's Supabase project. A sandbox server, and a rehearsal, must never use it. */
export const PRODUCTION_SUPABASE_URL = 'https://xoqqgenzhqefyeyzahim.supabase.co';

/**
 * Tenantry.Pro's embedded licence public key (SubjectPublicKeyInfo, base64). Production licences must be
 * signed with its private half. Every other environment must use a different keypair, so its licences
 * never validate in production.
 */
export const PRODUCTION_LICENCE_PUBLIC_KEY =
  'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEdSVQSNqR05D60p4aCn6RzJnyGHMz0S2iwuT9Ekf6Z0/q92jpkcoCZRUKQjZ6Od7zCSazkaD5FXJz8YxAKKc/jA==';
