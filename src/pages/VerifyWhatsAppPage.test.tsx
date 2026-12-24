/// <reference types="vitest/globals" />
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { VerifyWhatsAppPage } from './VerifyWhatsAppPage';
import { renderWithProviders } from '../tests/testUtils';

const api = vi.hoisted(() => ({
  verificationNumbers: vi.fn(),
  sendWhatsAppCode: vi.fn(),
  confirmWhatsAppCode: vi.fn(),
}));

vi.mock('../infra/authApi', () => ({ authApi: api }));
vi.mock('../infra/authStorage', () => ({ authStorage: { getAccessToken: () => 'jwt' } }));
vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ refreshUser: vi.fn().mockResolvedValue(undefined) }),
}));

describe('VerifyWhatsAppPage', () => {
  it('só envia depois da escolha e conclui com a tela de sucesso', async () => {
    api.verificationNumbers.mockResolvedValue({
      numbers: [
        { id: 'a', masked: '(••) •••••-1111', kind: 'main' },
        { id: 'b', masked: '(••) •••••-2222', kind: 'extra' },
      ],
    });
    api.sendWhatsAppCode.mockResolvedValue({ phoneHint: 'final 2222', resendInSeconds: 60 });
    api.confirmWhatsAppCode.mockResolvedValue({ success: true });
    renderWithProviders(<VerifyWhatsAppPage />);

    fireEvent.click(await screen.findByRole('radio', { name: /2222/ }));
    expect(api.sendWhatsAppCode).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /enviar código/i }));
    await waitFor(() => expect(api.sendWhatsAppCode).toHaveBeenCalledWith('jwt', 'b'));

    fireEvent.change(await screen.findByLabelText('Código de 6 números'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: /confirmar código/i }));
    expect(await screen.findByText(/conta verificada/i)).toBeInTheDocument();
  });
});
