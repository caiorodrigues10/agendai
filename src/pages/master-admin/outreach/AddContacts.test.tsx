import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { adminOutreachApi } from '../../../infra/adminOutreachApi';
import { Categories, categoryState } from './useCategories';
import { AddContacts } from './AddContacts';

const run = async (task: () => Promise<unknown>) => { await task(); };

describe('AddContacts', () => {
  it('cadastra os contatos assim que a planilha é escolhida', async () => {
    const save = vi.spyOn(adminOutreachApi, 'importLeads').mockResolvedValue({ imported: 2, alreadyExisted: 0, optedOutIgnored: 0, invalid: 0 });
    const { container } = render(<Categories.Provider value={categoryState([{ id: 'global', name: 'Barbearia', active: true }])}><AddContacts busy={false} run={run} /></Categories.Provider>);
    fireEvent.click(screen.getByRole('checkbox'));
    const csv = 'Nome;Número;DDD;Telefone\nMaria;104;11;91234-5678\nJoão;20;11;98765-4321\nSem DDD;1;;1234';
    const file = new File([csv], 'lista.csv');
    file.arrayBuffer = async () => new TextEncoder().encode(csv).buffer as ArrayBuffer;

    fireEvent.change(container.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [file] } });

    expect(await screen.findByText(/2 adicionados.*1 inválidos/)).toBeTruthy();
    expect(save).toHaveBeenCalledWith('Maria;1191234-5678\nJoão;1198765-4321', '', 'global');
  });
});
