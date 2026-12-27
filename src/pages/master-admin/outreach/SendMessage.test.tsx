import { fireEvent, render, screen } from '@testing-library/react';
import { SendMessage } from './SendMessage';
import { Categories, categoryState } from './useCategories';

const send = vi.hoisted(() => vi.fn().mockRejectedValue(new Error('Esse número não tem WhatsApp')));
vi.mock('../../../infra/adminOutreachApi', () => ({
  adminOutreachApi: { send, history: vi.fn().mockResolvedValue([]), settings: vi.fn().mockResolvedValue({ firstMessage: 'Olá {{nome}}! Sou do sistema.', firstImage: null }) },
}));

it('mostra a mensagem sem nome, confirma o envio e avisa quando falha', async () => {
  const ask = vi.fn();
  render(<Categories.Provider value={categoryState([{ id: 'global', name: 'Barbearia', active: true }])}>
    <SendMessage busy={false} ask={ask} />
  </Categories.Provider>);
  expect(await screen.findByText('Olá! Sou do sistema.')).toBeVisible();
  fireEvent.change(screen.getByRole('textbox', { name: 'Número do WhatsApp' }), { target: { value: '11912345678' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar mensagem' }));
  expect(send).not.toHaveBeenCalled();
  await ask.mock.calls[0]![0].run();
  expect(await screen.findByText('Esse número não tem WhatsApp')).toBeVisible();
});
