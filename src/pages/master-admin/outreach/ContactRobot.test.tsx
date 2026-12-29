import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ContactRobot } from './ContactRobot';

vi.mock('../../../infra/adminOutreachApi', () => ({
  adminOutreachApi: {
    finder: async () => ({
      receita: { month: '2026-12', filesDone: 3, files: 10, linesRead: 0, added: 1500, lastRunAt: null, error: 'Base da Receita indisponível' },
      map: { statesDone: 0, lastRunAt: null },
      link: null,
    }),
  },
}));

describe('robô de contatos', () => {
  it('mostra o andamento e o erro', async () => {
    render(<ContactRobot canManage busy={false} run={async () => undefined} />);
    expect(await screen.findByText(/3 de 10 arquivos/)).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('indisponível');
  });
});
