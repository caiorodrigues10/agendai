import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AdminTables } from './AdminTables';

describe('AdminTables', () => {
  it('coloca o título da coluna em cada célula', () => {
    render(
      <>
        <table>
          <thead><tr><th>Nome</th><th>Estado</th></tr></thead>
          <tbody><tr><td>Studio</td><td>Ligado</td></tr></tbody>
        </table>
        <AdminTables />
      </>,
    );
    expect(screen.getByText('Ligado')).toHaveAttribute('data-label', 'Estado');
    expect(screen.getByRole('table')).toHaveAttribute('data-cards');
  });

  it('não rotula célula que ocupa várias colunas', () => {
    render(
      <>
        <table>
          <thead><tr><th>Nome</th><th>Estado</th></tr></thead>
          <tbody><tr><td colSpan={2}>Nada encontrado</td></tr></tbody>
        </table>
        <AdminTables />
      </>,
    );
    expect(screen.getByText('Nada encontrado')).not.toHaveAttribute('data-label');
  });
});
