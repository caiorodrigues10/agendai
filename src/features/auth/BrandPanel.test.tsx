import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { BrandPanel, CHAVE_CENA } from './BrandPanel';
import { CENAS } from './brandScenes';

const cenaAtual = () =>
  CENAS.findIndex((c) => screen.getByLabelText(`Ver ${c.nome}`).getAttribute('aria-current') === 'true');

describe('BrandPanel', () => {
  beforeEach(() => window.localStorage.clear());

  it('mostra a cena seguinte a cada carregamento e volta ao começo', () => {
    const vistas = Array.from({ length: CENAS.length + 1 }, () => {
      const tela = render(<BrandPanel />);
      const i = cenaAtual();
      tela.unmount();
      return i;
    });
    expect(vistas).toEqual([0, 1, 2, 3, 0]);
  });

  it('permite escolher a cena e ignora valor salvo inválido', () => {
    window.localStorage.setItem(CHAVE_CENA, 'lixo');
    render(<BrandPanel />);
    expect(cenaAtual()).toBe(0);
    fireEvent.click(screen.getByLabelText('Ver Fila'));
    expect(cenaAtual()).toBe(3);
  });
});
