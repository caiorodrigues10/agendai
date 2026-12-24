/// <reference types="vitest/globals" />
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { ForgotPasswordPage } from './ForgotPasswordPage';
import { renderWithProviders } from '../tests/testUtils';

const api = vi.hoisted(() => ({
  recoveryNumbers: vi.fn(),
  forgotPasswordWhatsApp: vi.fn(),
}));

vi.mock('../infra/authApi', () => ({ authApi: api }));
vi.mock('../utils/recaptcha', () => ({ getRecaptchaToken: vi.fn().mockResolvedValue('tk') }));

const openWhatsApp = () => {
  renderWithProviders(<ForgotPasswordPage />);
  fireEvent.click(screen.getByRole('button', { name: 'WhatsApp' }));
  fireEvent.change(screen.getByLabelText('E-mail', { selector: 'input' }), {
    target: { value: 'dono@salao.com' },
  });
  fireEvent.click(screen.getByRole('button', { name: /ver meus números/i }));
};

describe('ForgotPasswordPage — código pelo WhatsApp', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.forgotPasswordWhatsApp.mockResolvedValue({ message: 'ok' });
  });

  it('lista os números e envia para o escolhido', async () => {
    api.recoveryNumbers.mockResolvedValue({
      numbers: [
        { id: 'a', masked: '(••) •••••-1111', kind: 'main' },
        { id: 'b', masked: '(••) •••••-2222', kind: 'extra' },
      ],
    });
    openWhatsApp();

    fireEvent.click(await screen.findByRole('radio', { name: /2222/ }));
    fireEvent.click(screen.getByRole('button', { name: /enviar código/i }));

    await waitFor(() =>
      expect(api.forgotPasswordWhatsApp).toHaveBeenCalledWith('dono@salao.com', 'tk', 'b')
    );
    expect(await screen.findByLabelText('Código de 6 números')).toBeInTheDocument();
  });

  it('sem números, orienta a usar o e-mail e não envia nada', async () => {
    api.recoveryNumbers.mockResolvedValue({ numbers: [] });
    openWhatsApp();

    expect(await screen.findByRole('status')).toHaveTextContent(/opção E-mail/);
    expect(api.forgotPasswordWhatsApp).not.toHaveBeenCalled();
  });
});
