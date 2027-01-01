import { generateKeyPairSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { licenceKeyId, signLicence } from '@/server/integrations/licensing/licence-token.mjs';
import { licencesDue } from './licences-due.mjs';

const old = generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).privateKey;
const current = generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).privateKey;
const licence = (customerId: string, key: typeof old) => ({
  customer_id: customerId,
  jwt: signLicence({ customerId }, key),
});

describe('licencesDue', () => {
  it('issues another licence to a customer whose only one was signed by an earlier key, and one to who has none', () => {
    const licences = [licence('ctm_old', old), licence('ctm_new', old), licence('ctm_new', current)];

    expect(licencesDue(['ctm_old', 'ctm_none', 'ctm_new'], licences, licenceKeyId(current))).toEqual([
      'ctm_none',
      'ctm_old',
    ]);
  });

  it('counts a customer once, and a licence it cannot read as none', () => {
    expect(
      licencesDue(['ctm_1', 'ctm_1'], [{ customer_id: 'ctm_1', jwt: 'not a licence' }], licenceKeyId(current)),
    ).toEqual(['ctm_1']);
  });
});
