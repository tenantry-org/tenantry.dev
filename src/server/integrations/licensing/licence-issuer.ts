import 'server-only';
import type { KeyObject } from 'node:crypto';
import { serverConfig } from '@/server/config/server-config';
import { type LicenceClaims, signLicence } from '@/server/integrations/licensing/licence-token.mjs';

export { type LicenceClaims, licenceKeyId } from '@/server/integrations/licensing/licence-token.mjs';

/** Signs a licence with this environment's key (`LICENCE_SIGNING_PRIVATE_KEY`), unless given another. */
export function issueLicence(claims: LicenceClaims, key: KeyObject = serverConfig().licenceSigningKey): string {
  return signLicence(claims, key);
}
