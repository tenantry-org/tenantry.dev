import { describe, expect, it } from 'vitest';
import { metadata as eula } from './eula/page';
import { metadata as privacy } from './privacy/page';
import { metadata as refunds } from './refunds/page';
import { metadata as terms } from './terms/page';

describe('the legal pages', () => {
  it('each have their own description and canonical address', () => {
    const pages = { eula, privacy, refunds, terms };

    for (const [name, metadata] of Object.entries(pages)) {
      expect(metadata.alternates.canonical).toBe(`/legal/${name}`);
      expect(metadata.description.length).toBeLessThanOrEqual(160);
    }
    expect(new Set(Object.values(pages).map(({ description }) => description)).size).toBe(4);
  });
});
