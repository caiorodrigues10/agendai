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

function setup(staff = team) {
  const onUpdateTeam = vi.fn().mockResolvedValue(undefined);
  render(
    <MemoryRouter>
      <TeamManager
        staff={staff}
        shopWhatsApp="+55 17 98765-4321"
        onUpdateTeam={onUpdateTeam}
        currentAdminId="o-1"
      />
    </MemoryRouter>
  );
  return onUpdateTeam;
}

describe('TeamManager — editar, excluir e reordenar', () => {
  it('identifica o contato do estabelecimento apenas para o próprio dono sem telefone', () => {
    setup([...team, { ...team[0], id: 'o-2', name: 'Outra pessoa' }]);

    expect(screen.getByText('WhatsApp do estabelecimento')).toBeInTheDocument();
    expect(screen.getByText('(17) 98765-4321')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Detalhes de Rafael Monteiro' }));
    expect(screen.getByRole('link', { name: 'Configurações do salão' })).toHaveAttribute(
      'href',
      '/app/settings?section=shop'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Editar dados de Lucas Prado' }));
    expect(screen.getByLabelText(/WhatsApp/)).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(screen.getByLabelText(/WhatsApp/)).toHaveValue('');
  });

  it('prioriza o telefone individual do dono e preserva o DDD 55', () => {
    setup([{ ...team[0], phone: '55912345678' }]);

    expect(screen.getByText('(55) 91234-5678')).toBeInTheDocument();
    expect(screen.queryByText('WhatsApp do estabelecimento')).not.toBeInTheDocument();
    expect(screen.queryByText('(17) 98765-4321')).not.toBeInTheDocument();
  });

  it('formata o WhatsApp do funcionário e mantém o valor original ao editar apenas o nome', async () => {
    const employee = { ...team[1], phone: '+5555987654321' };
    const onUpdateTeam = setup([team[0], employee]);

    expect(screen.getByText('(55) 98765-4321')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Editar dados de Lucas Prado' }));
    expect(screen.getByLabelText(/WhatsApp/)).toHaveValue('(55) 98765-4321');
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Lucas Pereira' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() =>
      expect(onUpdateTeam).toHaveBeenCalledWith([team[0], { ...employee, name: 'Lucas Pereira' }])
    );
  });

  it('salva uma troca de número do funcionário', async () => {
    const employee = { ...team[1], phone: '55987654321' };
    const onUpdateTeam = setup([team[0], employee]);

    fireEvent.click(screen.getByRole('button', { name: 'Editar dados de Lucas Prado' }));
    fireEvent.change(screen.getByLabelText(/WhatsApp/), { target: { value: '11987654321' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() =>
      expect(onUpdateTeam).toHaveBeenCalledWith([team[0], { ...employee, phone: '11987654321' }])
    );
  });

  it('preserva todos os dígitos de um telefone antigo ao editar apenas o nome', async () => {
    const employee = { ...team[1], phone: '5511888887777' };
    const onUpdateTeam = setup([team[0], employee]);
    fireEvent.click(screen.getByRole('button', { name: 'Editar dados de Lucas Prado' }));
    expect(screen.getByLabelText(/WhatsApp/)).toHaveValue(employee.phone);
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Lucas Pereira' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(onUpdateTeam).toHaveBeenCalledWith([team[0], { ...employee, name: 'Lucas Pereira' }])
    );
  });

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
    expect(sent).toEqual([team[0], team[2], team[1]]);
  });
});
