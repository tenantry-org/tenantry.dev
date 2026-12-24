import { describe, expect, it } from 'vitest';
import { HERO_SNIPPET } from '@/components/home/hero-section/hero-section';
import { REGISTRY_SNIPPET } from '@/components/home/registry/registry';
import { WORKFLOWS } from '@/components/pro/workflows';
import { PRO_LIBRARIES, ProOffer } from '@/constants/pro-offer';

describe('the marketing pages', () => {
  // At 13 px a code box beside its text shows 66 characters on a desktop; longer lines are cut off until scrolled to.
  it.each([
    ['the hero', HERO_SNIPPET],
    ['the registry', REGISTRY_SNIPPET],
    ...WORKFLOWS.map(({ title, code }) => [title, code]),
  ])('fits every line of the sample of %s', (_, code) => {
    expect(code.split('\n').filter((line) => line.length > 66)).toEqual([]);
  });

  it('gives the version of each library the offer names, since Pro supports only that one', () => {
    for (const library of ['Hangfire', 'Quartz.NET', 'MassTransit', 'Rebus']) {
      expect(PRO_LIBRARIES).toMatch(new RegExp(`${library} \\d`));
    }
    expect(ProOffer.features.join('\n')).toContain(PRO_LIBRARIES);
  });
});
