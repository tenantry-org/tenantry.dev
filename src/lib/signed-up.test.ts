import { describe, expect, it } from 'vitest';
import { markSignedUp, signedUp } from './signed-up';

const mark = (page: string, method: 'email' | 'github' = 'email') =>
  markSignedUp(new URL(page, 'https://tenantry.dev'), method).href;

describe('signedUp', () => {
  it('reads what markSignedUp marked, and gives the address back without the mark', () => {
    expect(signedUp(mark('/set-password?next=%2Fdashboard%2Fpro'))).toEqual({
      event: { method: 'email', next: 'other' },
      page: '/set-password?next=%2Fdashboard%2Fpro',
    });
    expect(signedUp(mark('/docs?a=1#install', 'github'))).toEqual({
      event: { method: 'github', next: 'other' },
      page: '/docs?a=1#install',
    });
  });

  it('says when the sign-up was on the way to the checkout, without the address', () => {
    expect(signedUp(mark('/set-password?next=%2Fcheckout%2Fpri_1'))?.event).toEqual({
      method: 'email',
      next: 'checkout',
    });
    expect(signedUp(mark('/checkout/pri_1', 'github'))?.event).toEqual({ method: 'github', next: 'checkout' });
  });

  it.each(['https://tenantry.dev/', 'https://tenantry.dev/?signed-up', 'https://tenantry.dev/?signed-up=1'])(
    'counts nothing at %s',
    (address) => {
      expect(signedUp(address)).toBeNull();
    },
  );
});
