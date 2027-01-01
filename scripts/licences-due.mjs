/**
 * The customers scripts/issue-licence.mjs issues a licence to: those it may issue one to, without one signed by this key.
 * A run that was cut off is therefore finished by running it again, and no customer gets two under one key.
 *
 * @param {string[]} customerIds
 * @param {{ customer_id: string, jwt: string }[]} licences The licences those customers have.
 * @param {string} keyId The signing key's id (licenceKeyId).
 */
export function licencesDue(customerIds, licences, keyId) {
  const have = new Set(licences.filter(({ jwt }) => signedBy(jwt) === keyId).map((licence) => licence.customer_id));
  return [...new Set(customerIds)].filter((id) => !have.has(id)).sort();
}

/** The id of the key that signed the licence (its header's `kid`), or null when it cannot be read. */
function signedBy(jwt) {
  try {
    return JSON.parse(Buffer.from(jwt.split('.')[0], 'base64url').toString()).kid ?? null;
  } catch {
    return null;
  }
}
