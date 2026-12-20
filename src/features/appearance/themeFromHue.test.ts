import { describe, expect, it } from 'vitest';
import {
  evaluateThemeContrast,
  failingContrastChecks,
  isHexColor,
} from '../../shared/pageThemeContrast';
import { hslToHex, hueOfHex, themeFromHue } from './themeFromHue';

const HUES = Array.from({ length: 360 }, (_, h) => h);

describe('themeFromHue', () => {
  it.each(['dark', 'light'] as const)(
    'qualquer matiz gera tema %s com contraste válido',
    variant => {
      for (const hue of HUES) {
        const colors = themeFromHue(hue, variant);
        Object.values(colors).forEach(c => expect(isHexColor(c)).toBe(true));
        const failing = failingContrastChecks(evaluateThemeContrast(colors));
        expect(failing.map(f => `${variant}@${hue}:${f.key}=${f.ratio}`)).toEqual([]);
      }
    }
  );

  it('variante escura tem fundo mais escuro que o texto e a clara o inverso', () => {
    const dark = themeFromHue(200, 'dark');
    const light = themeFromHue(200, 'light');
    expect(dark.backgroundColor < dark.textColor).toBe(true);
    expect(light.backgroundColor > light.textColor).toBe(true);
  });

  it('normaliza matizes fora de 0–359', () => {
    expect(themeFromHue(360, 'dark')).toEqual(themeFromHue(0, 'dark'));
    expect(themeFromHue(-10, 'light')).toEqual(themeFromHue(350, 'light'));
  });

  it('hueOfHex lê o matiz do destaque gerado', () => {
    for (const hue of [0, 60, 160, 260, 330]) {
      const found = hueOfHex(themeFromHue(hue, 'dark').accentColor);
      expect(Math.abs(found - hue)).toBeLessThanOrEqual(2);
    }
  });

  it('hslToHex converte cores conhecidas', () => {
    expect(hslToHex(0, 100, 50)).toBe('#FF0000');
    expect(hslToHex(120, 100, 50)).toBe('#00FF00');
    expect(hslToHex(240, 100, 50)).toBe('#0000FF');
  });
});
