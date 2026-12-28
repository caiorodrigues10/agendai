import { useEffect, useRef, useState } from 'react';

interface GoogleIdentity {
  initialize(options: {
    client_id: string;
    callback: (response: { credential?: string }) => void;
    auto_select: boolean;
  }): void;
  renderButton(host: HTMLElement, options: Record<string, string | number>): void;
}

function identity() {
  return (window as Window & { google?: { accounts?: { id?: GoogleIdentity } } }).google?.accounts
    ?.id;
}

let loading: Promise<GoogleIdentity> | undefined;

function loadGoogle() {
  const api = identity();
  if (api) return Promise.resolve(api);
  if (loading) return loading;
  loading = new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    const finish = () => {
      clearTimeout(timer);
      script.onload = script.onerror = null;
      const gis = identity();
      if (gis) resolve(gis);
      else {
        script.remove();
        reject(new Error('Google indisponível'));
      }
    };
    const timer = window.setTimeout(finish, 15000);
    script.onload = script.onerror = finish;
    document.head.appendChild(script);
  }).finally(() => {
    loading = undefined;
  });
  return loading;
}

interface Props {
  clientId: string;
  mode: 'login' | 'register';
  disabled: boolean;
  onCredential: (token: string) => void;
}

export function GoogleButton({ clientId, mode, disabled, onCredential }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const handler = useRef(onCredential);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    handler.current = disabled ? () => undefined : onCredential;
  }, [disabled, onCredential]);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let active = true;
    void loadGoogle()
      .then(gis => {
        if (!active) return;
        gis.initialize({
          client_id: clientId,
          auto_select: false,
          callback: ({ credential }) => {
            if (!active) return;
            if (credential) handler.current(credential);
            else setStatus('error');
          },
        });
        gis.renderButton(element, {
          type: 'standard',
          size: 'large',
          text: mode === 'login' ? 'signin_with' : 'signup_with',
          locale: 'pt-BR',
          logo_alignment: 'center',
          shape: window.matchMedia?.('(max-width: 639px)').matches ? 'pill' : 'rectangular',
          theme: window.matchMedia?.('(max-width: 639px)').matches ? 'filled_black' : 'outline',
          width: Math.min(element.clientWidth || 320, 400),
        });
        setStatus('ready');
      })
      .catch(() => {
        if (active) setStatus('error');
      });
    return () => {
      active = false;
      element.replaceChildren();
    };
  }, [clientId, mode, attempt]);

  return (
    <div className="auth-google-host min-h-12 text-center text-sm" hidden={disabled}>
      <div ref={host} style={{ colorScheme: "light" }} className="flex justify-center" hidden={status === 'error'} />
      {status === 'loading' && <span role="status">Carregando Google…</span>}
      {status === 'error' && (
        <div role="alert">
          Não foi possível carregar o Google.{' '}
          <button
            type="button"
            className="underline"
            onClick={() => {
              setStatus('loading');
              setAttempt(value => value + 1);
            }}
          >
            Tentar novamente
          </button>
        </div>
      )}
    </div>
  );
}
