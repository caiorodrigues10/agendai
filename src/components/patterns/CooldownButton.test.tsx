/// <reference types="vitest/globals" />
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useCooldown } from '../../hooks/useCooldown';
import { CooldownButton } from './CooldownButton';

const Demo = ({ error }: { error?: unknown }) => {
  const cooldown = useCooldown('demo');
  return (
    <CooldownButton
      cooldown={cooldown}
      onClick={() => (error ? cooldown.startFromError(error) : cooldown.start())}
    >
      Enviar código
    </CooldownButton>
  );
};

const advance = (seconds: number) => {
  for (let i = 0; i < seconds; i++) act(() => void vi.advanceTimersByTime(1000));
};

describe('CooldownButton', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('bloqueia, conta e libera', () => {
    render(<Demo />);
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button')).toBeDisabled();
    expect(screen.getByRole('button')).toHaveTextContent('Reenviar em 1:00');
    advance(60);
    expect(screen.getByRole('button', { name: 'Enviar código' })).toBeEnabled();
  });

  it('continua bloqueado depois de remontar', () => {
    const first = render(<Demo />);
    fireEvent.click(screen.getByRole('button'));
    first.unmount();
    act(() => void vi.advanceTimersByTime(20_000));
    render(<Demo />);
    expect(screen.getByRole('button')).toHaveTextContent('Reenviar em 0:40');
  });

  it('usa o tempo informado pelo servidor no erro 429', () => {
    render(<Demo error={{ statusCode: 429, retryAfter: 125 }} />);
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button')).toHaveTextContent('Reenviar em 2:05');
  });

  it('não bloqueia em outros erros', () => {
    render(<Demo error={{ statusCode: 500 }} />);
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button')).toBeEnabled();
  });
});
