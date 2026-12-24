/// <reference types="vitest/globals" />

type Win = { grecaptcha?: Record<string, unknown> };

describe('getRecaptchaToken no primeiro clique', () => {
  afterEach(() => {
    delete (window as Win).grecaptcha;
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('espera o grecaptcha.ready antes de chamar execute', async () => {
    vi.stubEnv('VITE_RECAPTCHA_SITE_KEY', 'chave');
    vi.resetModules();
    // Como no Google: no onload só existe `ready`; `execute` aparece depois.
    vi.spyOn(document.head, 'appendChild').mockImplementation(node => {
      const grecaptcha: Record<string, unknown> = {
        ready: (callback: () => void) =>
          setTimeout(() => {
            grecaptcha.execute = async () => 'token';
            callback();
          }, 10),
      };
      (window as Win).grecaptcha = grecaptcha;
      setTimeout(() => (node as HTMLScriptElement).onload?.(new Event('load')), 0);
      return node;
    });

    const { getRecaptchaToken } = await import('./recaptcha');
    await expect(getRecaptchaToken('login')).resolves.toBe('token');
  });
});
