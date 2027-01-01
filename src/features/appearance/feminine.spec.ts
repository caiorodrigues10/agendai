import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../../shared/pageThemeContrast';
import { FEMININE_PALETTES, isFeminineSegment } from './feminine';

describe('visual feminino', () => {
  it('vale para cabeleireiro e manicure, não para barbearia', () => {
    expect(isFeminineSegment('HAIR_SALON')).toBe(true);
    expect(isFeminineSegment('NAIL_STUDIO')).toBe(true);
    expect(isFeminineSegment('BARBERSHOP')).toBe(false);
  });

  it('todas as paletas têm texto legível', () => {
    for (const palette of FEMININE_PALETTES) {
      for (const c of [palette.light, palette.dark]) {
        for (const fg of [c.textColor, c.textMutedColor, c.accentColor]) {
          expect(contrastRatio(fg, c.backgroundColor)).toBeGreaterThanOrEqual(4.5);
          expect(contrastRatio(fg, c.surfaceColor)).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });
});
