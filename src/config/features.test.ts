/// <reference types="vitest/globals" />
import { describe, expect, it } from 'vitest';
import { isPostsEnabled, parseFeatureFlag } from './features';

describe('parseFeatureFlag', () => {
  it('só "true" liga a flag', () => {
    expect(parseFeatureFlag('true')).toBe(true);
    expect(parseFeatureFlag('TRUE')).toBe(true);
    expect(parseFeatureFlag('  true  ')).toBe(true);
  });

  it('qualquer outro valor mantém desligado', () => {
    for (const value of ['false', 'FALSE', '0', '1', 'yes', '', '   ', undefined, null, 1, true]) {
      expect(parseFeatureFlag(value)).toBe(false);
    }
  });
});

describe('isPostsEnabled', () => {
  it('lê a env a cada chamada (permite trocar a flag em runtime)', () => {
    vi.stubEnv('VITE_POSTS_ENABLED', 'true');
    expect(isPostsEnabled()).toBe(true);
    vi.stubEnv('VITE_POSTS_ENABLED', 'false');
    expect(isPostsEnabled()).toBe(false);
    vi.unstubAllEnvs();
  });

  it('sem a variável, o módulo fica desligado (default do produto)', () => {
    vi.stubEnv('VITE_POSTS_ENABLED', undefined);
    expect(isPostsEnabled()).toBe(false);
    vi.unstubAllEnvs();
  });
});
