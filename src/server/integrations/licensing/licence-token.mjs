import { createHash, createPublicKey, sign as cryptoSign } from 'node:crypto';

/**
 * Tenantry.Pro's licence keys, signed with a key given as an argument: this module reads no configuration and is plain
 * JavaScript, so scripts/issue-licence.mjs can use it, and licence-issuer.ts signs with the server's key.
 *
 * A licence is a standard JWS/JWT signed with ES256 (RFC 7518 §3.4): the signature is the 64-byte r‖s
 * concatenation (IEEE P1363), which Node's crypto produces with `dsaEncoding: 'ieee-p1363'` and which any
 * JWT library verifies. Its header names the signing key (`kid`, the key's RFC 7638 JWK thumbprint), and its
 * claims name the issuer (`iss`), the product (`aud`) and the licence format (`ver`). Tenantry.Pro requires all
 * three and finds the public key by `kid` among those it embeds, so a new signing key can be added without
 * invalidating licences already issued. `licence-contract.json` pins the format between the two repos.
 *
 * A licence does not expire: it has no `exp`, and Tenantry.Pro accepts any key it can verify. A customer is issued one
 * when their access starts and keeps it, since the subscription gates the package feed (and so new versions), not the
 * key. Only when Tenantry.Pro stops embedding the public key it was signed for does a customer need another
 * (scripts/issue-licence.mjs); they keep the first for the versions that do embed it.
 *
 * The private key lives ONLY in the portal's secret store, as `LICENCE_SIGNING_PRIVATE_KEY` (PKCS#8 PEM), and in the
 * operator's offline copy. The matching public half is embedded in the published `Tenantry.Pro` package.
 */

const ISSUER = 'Tenantry';
const AUDIENCE = 'tenantry-pro';
/** The licence format. Tenantry.Pro refuses a format it does not know, so change it only with a Pro release that reads it. */
const FORMAT_VERSION = 1;

/**
 * @typedef {object} LicenceClaims
 * @property {string} customerId Paddle customer id: becomes the JWT `sub`.
 */

/** @param {Buffer | string} input */
function base64Url(input) {
  return Buffer.from(input).toString('base64url');
}

/**
 * The key id of a P-256 key: its RFC 7638 JWK thumbprint, the base64url SHA-256 of its required JWK members in
 * lexicographic order. Tenantry.Pro computes the same id from each public key it embeds.
 *
 * @param {import('node:crypto').KeyObject} key
 * @returns {string}
 */
export function licenceKeyId(key) {
  const publicKey = key.type === 'private' ? createPublicKey(key) : key;
  const { crv, x, y } = publicKey.export({ format: 'jwk' });

  return createHash('sha256')
    .update(JSON.stringify({ crv, kty: 'EC', x, y }))
    .digest('base64url');
}

/**
 * Signs a Tenantry.Pro licence (ES256) with the key and returns the compact JWT string.
 *
 * @param {LicenceClaims} claims
 * @param {import('node:crypto').KeyObject} key
 * @returns {string}
 */
export function signLicence(claims, key) {
  const nowSeconds = Math.floor(Date.now() / 1000);

  const header = base64Url(JSON.stringify({ alg: 'ES256', typ: 'JWT', kid: licenceKeyId(key) }));
  const payload = base64Url(
    JSON.stringify({
      iss: ISSUER,
      aud: AUDIENCE,
      ver: FORMAT_VERSION,
      sub: claims.customerId,
      iat: nowSeconds,
    }),
  );

  const signingInput = `${header}.${payload}`;
  // JWS ES256 signatures are r‖s (IEEE P1363), not Node's default DER encoding.
  const signature = cryptoSign('sha256', Buffer.from(signingInput, 'ascii'), { key, dsaEncoding: 'ieee-p1363' });

  return `${signingInput}.${base64Url(signature)}`;
}
