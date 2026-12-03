import { describe, expect, it } from 'vitest';
import { THEMES } from '../../src/ui/wheel';
import { TEXT_PLATES, contrast, hexOf, inkFor } from '../../src/ui/ink';

describe('ink on plates', () => {
  it('clears WCAG AA for every text and plate pair', () => {
    for (const pair of TEXT_PLATES) {
      expect(contrast(pair.ink, pair.plate), pair.note).toBeGreaterThanOrEqual(4.5);
    }
    for (const theme of THEMES) {
      const plate = hexOf(theme.color);
      expect(contrast(inkFor(plate), plate), theme.label).toBeGreaterThanOrEqual(4.5);
    }
  });
});
