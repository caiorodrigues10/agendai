/// <reference types="vitest/globals" />
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { PanelHeader } from './panelSections';

function renderHeader(onPreview?: () => void) {
  render(
    <PanelHeader
      saving={false}
      canSave
      onPreview={onPreview}
      livePreview={<span data-testid="live-slot" />}
      onRestore={vi.fn()}
      onSave={vi.fn()}
    />
  );
}

describe('PanelHeader — prévia do perfil', () => {
  it('explica a prévia num cartão e o abre ao tocar', () => {
    const onPreview = vi.fn();
    renderHeader(onPreview);
    const card = screen.getByTestId('open-preview-card');
    expect(card).toHaveAccessibleName('Abrir página completa');
    expect(screen.getByText('É assim que seus clientes veem')).toBeInTheDocument();
    expect(screen.getByTestId('live-slot')).toBeInTheDocument();
    fireEvent.click(card);
    expect(onPreview).toHaveBeenCalledTimes(1);
  });

  it('o botão da barra usa um rótulo que diz o que faz', () => {
    const onPreview = vi.fn();
    renderHeader(onPreview);
    const button = screen.getByTestId('open-preview');
    expect(button).toHaveTextContent('Ver como fica');
    fireEvent.click(button);
    expect(onPreview).toHaveBeenCalledTimes(1);
  });

  it('sem onPreview não mostra cartão nem botão', () => {
    renderHeader();
    expect(screen.queryByTestId('open-preview-card')).not.toBeInTheDocument();
    expect(screen.queryByTestId('open-preview')).not.toBeInTheDocument();
  });
});
