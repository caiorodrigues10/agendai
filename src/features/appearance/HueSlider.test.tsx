/// <reference types="vitest/globals" />
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeHueControl } from './HueSlider';

function renderControl(overrides: Partial<React.ComponentProps<typeof ThemeHueControl>> = {}) {
  const props: React.ComponentProps<typeof ThemeHueControl> = {
    activeAccent: '#2CB58A',
    onApply: vi.fn(),
    onReset: vi.fn(),
    isDefault: false,
    ...overrides,
  };
  render(<ThemeHueControl {...props} />);
  return props;
}

describe('ThemeHueControl', () => {
  it('gera o tema claro e escuro ao arrastar o slider', () => {
    const props = renderControl();
    fireEvent.change(screen.getByTestId('theme-hue-slider'), { target: { value: '260' } });
    expect(props.onApply).toHaveBeenCalledTimes(1);
    const [dark, light] = (props.onApply as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(dark.accentColor).toMatch(/^#[0-9A-F]{6}$/);
    expect(light.backgroundColor).not.toBe(dark.backgroundColor);
  });

  it('restaurar chama onReset quando há cor personalizada', () => {
    const props = renderControl();
    const reset = screen.getByTestId('theme-hue-reset');
    expect(reset).toBeEnabled();
    fireEvent.click(reset);
    expect(props.onReset).toHaveBeenCalledTimes(1);
  });

  it('desabilita restaurar quando já está na cor padrão', () => {
    renderControl({ isDefault: true });
    expect(screen.getByTestId('theme-hue-reset')).toBeDisabled();
  });

  it('reposiciona o slider quando o destaque muda por fora (paleta/restaurar)', () => {
    const { rerender } = render(
      <ThemeHueControl activeAccent="#3CDD69" onApply={vi.fn()} onReset={vi.fn()} isDefault={false} />
    );
    const before = (screen.getByTestId('theme-hue-slider') as HTMLInputElement).value;
    rerender(
      <ThemeHueControl activeAccent="#7845DE" onApply={vi.fn()} onReset={vi.fn()} isDefault={false} />
    );
    const after = (screen.getByTestId('theme-hue-slider') as HTMLInputElement).value;
    expect(after).not.toBe(before);
  });
});
