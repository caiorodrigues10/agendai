/// <reference types="vitest/globals" />
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TeamManager } from './TeamManager';
import type { StaffMember } from '../../types';

const team: StaffMember[] = [
  { id: 'o-1', name: 'Rafael Monteiro', email: 'dono@x.com', role: 'OWNER' },
  { id: 'e-1', name: 'Lucas Prado', email: 'lucas@x.com', role: 'EMPLOYEE', permissions: [] },
  { id: 'e-2', name: 'Caio Nogueira', email: 'caio@x.com', role: 'EMPLOYEE', permissions: [] },
];

function setup(onUpdateTeam = vi.fn().mockResolvedValue(undefined)) {
  render(
    <MemoryRouter>
      <TeamManager staff={team} onUpdateTeam={onUpdateTeam} currentAdminId="o-1" />
    </MemoryRouter>
  );
  return onUpdateTeam;
}

describe('TeamManager — editar, excluir e reordenar', () => {
  it('edita nome e e-mail do funcionário e envia a equipe atualizada', async () => {
    const onUpdateTeam = setup();

    fireEvent.click(screen.getByRole('button', { name: 'Editar dados de Lucas Prado' }));
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Lucas P. Prado' } });
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'novo@x.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(onUpdateTeam).toHaveBeenCalledTimes(1));
    const sent = onUpdateTeam.mock.calls[0][0] as StaffMember[];
    expect(sent.find(m => m.id === 'e-1')).toMatchObject({
      name: 'Lucas P. Prado',
      email: 'novo@x.com',
    });
    expect(sent.find(m => m.id === 'e-2')?.name).toBe('Caio Nogueira');
  });

  it('recusa CPF inválido e senha fraca, sem salvar', async () => {
    const onUpdateTeam = setup();

    fireEvent.click(screen.getByRole('button', { name: 'Editar dados de Lucas Prado' }));
    fireEvent.change(screen.getByLabelText(/CPF/), { target: { value: '123' } });
    fireEvent.change(screen.getByLabelText(/Nova senha/), { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByText('CPF inválido')).toBeInTheDocument();
    expect(onUpdateTeam).not.toHaveBeenCalled();
  });

  it('exclui o funcionário depois da confirmação', async () => {
    const onUpdateTeam = setup();

    fireEvent.click(screen.getAllByRole('button', { name: 'Excluir membro' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar exclusão' }));

    await waitFor(() => expect(onUpdateTeam).toHaveBeenCalledTimes(1));
    const sent = onUpdateTeam.mock.calls[0][0] as StaffMember[];
    expect(sent.map(m => m.id)).toEqual(['o-1', 'e-2']);
  });

  it('move o card com as setas da alça e salva a nova ordem', async () => {
    const onUpdateTeam = setup();

    const handle = screen.getByRole('button', { name: /Mudar a ordem de Caio Nogueira/ });
    fireEvent.keyDown(handle, { key: 'ArrowUp' });

    await waitFor(() => expect(onUpdateTeam).toHaveBeenCalledTimes(1));
    const sent = onUpdateTeam.mock.calls[0][0] as StaffMember[];
    expect(sent.map(m => m.id)).toEqual(['o-1', 'e-2', 'e-1']);
  });
});
