/// <reference types="vitest/globals" />
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Switch } from './Switch';

/**
 * Contrato do interruptor compartilhado (`components/ui/Switch`).
 *
 * A geometria real (thumb dentro da trilha, área de clique ≥ 44×44, contraste
 * nos dois temas) é medida no navegador pelo E2E `e2e/offers-switch.spec.ts` —
 * o jsdom não faz layout. Aqui fica o contrato de acessibilidade/comportamento
 * **e** a âncora de layout que causou o bug (o thumb sem `left-*` saía da
 * trilha): se alguém remover a âncora, o teste de classes falha aqui e o E2E
 * de geometria falha no navegador.
 */

describe('Switch — interruptor compartilhado', () => {
  it('expõe role=switch com aria-checked, rótulo e title', () => {
    render(<Switch checked onToggle={vi.fn()} label="Desativar combo" />);

    const sw = screen.getByRole('switch', { name: 'Desativar combo' });
    expect(sw).toHaveAttribute('aria-checked', 'true');
    expect(sw).toHaveAttribute('title', 'Desativar combo');
    expect(sw).toHaveAttribute('type', 'button');
    // Sem aria-busy fora de requisição.
    expect(sw).not.toHaveAttribute('aria-busy');
    expect(sw).not.toBeDisabled();
  });

  it('reflete o estado desligado (aria-checked=false)', () => {
    render(<Switch checked={false} onToggle={vi.fn()} label="Ativar combo" />);

    expect(screen.getByRole('switch', { name: 'Ativar combo' })).toHaveAttribute(
      'aria-checked',
      'false'
    );
  });

  it('clique aciona onToggle uma vez', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(<Switch checked onToggle={onToggle} label="Desativar combo" />);

    await user.click(screen.getByRole('switch'));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('ativa com Espaço e com Enter (botão nativo)', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(<Switch checked={false} onToggle={onToggle} label="Ativar combo" />);

    const sw = screen.getByRole('switch');
    sw.focus();
    await user.keyboard(' ');
    expect(onToggle).toHaveBeenCalledTimes(1);

    await user.keyboard('{Enter}');
    expect(onToggle).toHaveBeenCalledTimes(2);
  });

  it('desabilitado não aciona', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(<Switch checked disabled onToggle={onToggle} label="Desativar combo" />);

    await user.click(screen.getByRole('switch'));
    expect(onToggle).not.toHaveBeenCalled();
  });

  it('durante a requisição fica disabled + aria-busy (sem duplo clique)', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    const { rerender } = render(
      <Switch checked busy onToggle={onToggle} label="Desativar combo" />
    );

    const sw = screen.getByRole('switch');
    expect(sw).toBeDisabled();
    expect(sw).toHaveAttribute('aria-busy', 'true');

    await user.click(sw);
    expect(onToggle).not.toHaveBeenCalled();

    // A requisição terminou: reabilita e limpa o aria-busy.
    rerender(<Switch checked busy={false} onToggle={onToggle} label="Desativar combo" />);
    expect(screen.getByRole('switch')).not.toBeDisabled();
    expect(screen.getByRole('switch')).not.toHaveAttribute('aria-busy');
  });

  it('devolve o foco ao interruptor após o ciclo de carregamento', async () => {
    const onToggle = vi.fn();
    const { rerender } = render(<Switch checked onToggle={onToggle} label="Desativar combo" />);
    const sw = screen.getByRole('switch');

    sw.focus();
    fireEvent.click(sw);
    // No navegador o `disabled` derruba o foco para <body>; o jsdom não faz
    // isso (e recusa blur em botão disabled), então simulamos a queda aqui.
    sw.blur();
    expect(document.activeElement).toBe(document.body);

    rerender(<Switch checked busy onToggle={onToggle} label="Desativar combo" />);
    rerender(<Switch checked={false} busy={false} onToggle={onToggle} label="Ativar combo" />);
    await waitFor(() => expect(document.activeElement).toBe(sw));
  });

  it('contrato de layout: thumb ancorado e caixa idêntica nos 2 estados', () => {
    const { rerender } = render(<Switch checked={false} onToggle={vi.fn()} label="X" />);

    // Âncora `left-px`/`top-px` — sem ela o thumb cai no centro da linha do
    // botão e sai da trilha (bug medido: 42 → 62 px em trilha de 44 px).
    const thumbOff = screen.getByRole('switch').querySelector('span');
    expect(thumbOff).toHaveClass('left-px', 'top-px');
    expect(thumbOff).toHaveClass('translate-x-0');

    // Borda sempre presente (mesmo padding-box nos dois estados).
    expect(screen.getByRole('switch')).toHaveClass('border');
    // Pseudo-elemento que garante a área de clique 46×46 (≥ 44×44) sem
    // inflar a trilha (±2 px horizontal não encosta no "Editar" a 8 px).
    expect(screen.getByRole('switch')).toHaveClass('before:-inset-x-0.5', 'before:-inset-y-3');

    rerender(<Switch checked onToggle={vi.fn()} label="X" />);
    const swOn = screen.getByRole('switch');
    const thumbOn = swOn.querySelector('span');
    expect(thumbOn).toHaveClass('left-px', 'top-px', 'translate-x-5');
    expect(swOn).toHaveClass('border');
  });
});
