/// <reference types="vitest/globals" />
import React from 'react';
import { render, screen } from '@testing-library/react';
import { MiniProfilePreview } from './MiniProfilePreview';

const COLORS = {
  accentColor: '#3CDD69',
  backgroundColor: '#0C130E',
  surfaceColor: '#17211A',
  textColor: '#EFF5F1',
  textMutedColor: '#A2B9AA',
};

describe('MiniProfilePreview', () => {
  it('usa as cores do tema e some do leitor de tela', () => {
    render(<MiniProfilePreview colors={COLORS} radiusStyle="rounded" buttonStyle="filled" />);
    const mini = screen.getByTestId('mini-profile-preview');
    expect(mini).toHaveAttribute('aria-hidden', 'true');
    expect(mini).toHaveStyle({ backgroundColor: COLORS.backgroundColor });
  });

  it('mostra a capa quando existe', () => {
    const { container } = render(
      <MiniProfilePreview
        colors={COLORS}
        radiusStyle="pill"
        buttonStyle="outline"
        coverUrl="https://example.com/capa.jpg"
      />
    );
    expect(container.querySelector('img')).toHaveAttribute('src', 'https://example.com/capa.jpg');
  });
});
