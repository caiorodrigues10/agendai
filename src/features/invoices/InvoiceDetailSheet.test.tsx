import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { InvoiceDetailSheet } from './InvoiceDetailSheet';
import { invoicesApi, type Invoice } from '../../infra/invoicesApi';
import { barbershopApi } from '../../infra/barbershopApi';

vi.mock('../../infra/invoicesApi', () => ({
  invoicesApi: {
    resendEmail: vi.fn(),
    resendWhatsApp: vi.fn(),
    download: vi.fn(),
    reissue: vi.fn(),
    cancel: vi.fn(),
  },
}));

vi.mock('../../infra/barbershopApi', () => ({
  barbershopApi: { getWhatsAppStatus: vi.fn() },
}));

vi.mock('../../contexts/BarbershopFiltersContext', () => ({
  useBarbershopFilters: () => ({ barbershopId: 'shop-1' }),
}));

const resendEmail = vi.mocked(invoicesApi.resendEmail);
const resendWhatsApp = vi.mocked(invoicesApi.resendWhatsApp);
const getWhatsAppStatus = vi.mocked(barbershopApi.getWhatsAppStatus);

const invoice: Invoice = {
  id: 'inv-1',
  number: '000042',
  status: 'ISSUED',
  customerName: 'Ana Souza',
  customerDocument: '11122233344',
  customerEmail: 'ana@exemplo.com',
  customerPhone: '(11) 99999-8888',
  items: [{ description: 'Corte', quantity: 1, unitAmountCents: 5000 }],
  totalCents: 5000,
  issuedAt: '2026-12-10T12:00:00Z',
  createdAt: '2026-12-10T11:00:00Z',
  rejectionReason: null,
  cancelReason: null,
  pdfUrl: null,
  xmlUrl: null,
  appointmentId: 'appt-1',
};

function renderSheet(overrides: Partial<Invoice> = {}) {
  const onClose = vi.fn();
  const onChanged = vi.fn();
  const onNotify = vi.fn();
  render(
    <InvoiceDetailSheet
      invoice={{ ...invoice, ...overrides }}
      onClose={onClose}
      onChanged={onChanged}
      onNotify={onNotify}
    />
  );
  return { onClose, onChanged, onNotify };
}

beforeEach(() => {
  vi.clearAllMocks();
  resendEmail.mockResolvedValue({ channel: 'EMAIL', to: 'ana@exemplo.com' });
  resendWhatsApp.mockResolvedValue({ channel: 'WHATSAPP', to: '5511999998888' });
  getWhatsAppStatus.mockResolvedValue({
    status: 'open',
    connected: true,
    method: 'qr',
    qrcodeBase64: null,
    pairingCode: null,
  });
});

it('confirma o destinatário do e-mail já preenchido e envia com carregamento', async () => {
  const user = userEvent.setup();
  let resolveSend: (value: unknown) => void = () => undefined;
  resendEmail.mockReturnValue(new Promise(resolve => (resolveSend = resolve)));
  const { onNotify } = renderSheet();

  await user.click(screen.getByRole('button', { name: 'Reenviar por e-mail' }));

  const dialog = screen.getByRole('alertdialog');
  expect(dialog).toHaveTextContent('Confirme o destinatário antes de enviar.');
  const input = screen.getByLabelText(/Destinatário/) as HTMLInputElement;
  expect(input.value).toBe('ana@exemplo.com');

  await user.click(screen.getByRole('button', { name: 'Enviar' }));
  expect(screen.getByRole('button', { name: 'Aguarde…' })).toBeDisabled();

  await act(async () => {
    resolveSend({ channel: 'EMAIL', to: 'ana@exemplo.com' });
  });
  await waitFor(() => expect(resendEmail).toHaveBeenCalledWith('inv-1', 'ana@exemplo.com'));
  await waitFor(() =>
    expect(onNotify).toHaveBeenCalledWith(
      'Nota enviada por e-mail para ana@exemplo.com.',
      'success'
    )
  );
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
});

it('permite trocar o destinatário do e-mail e recusa valor inválido', async () => {
  const user = userEvent.setup();
  renderSheet();

  await user.click(screen.getByRole('button', { name: 'Reenviar por e-mail' }));
  const input = screen.getByLabelText(/Destinatário/);
  await user.clear(input);
  await user.type(input, 'novo@exemplo.com');

  const send = screen.getByRole('button', { name: 'Enviar' });
  expect(send).toBeEnabled();
  await user.click(send);
  await waitFor(() => expect(resendEmail).toHaveBeenCalledWith('inv-1', 'novo@exemplo.com'));

  // Valor inválido desabilita o envio e explica o motivo.
  resendEmail.mockClear();
  await user.click(screen.getByRole('button', { name: 'Reenviar por e-mail' }));
  const invalid = screen.getByLabelText(/Destinatário/);
  await user.clear(invalid);
  await user.type(invalid, 'nao-eh-email');
  expect(screen.getByRole('button', { name: 'Enviar' })).toBeDisabled();
  expect(screen.getByRole('alert')).toHaveTextContent(/E-mail inválido/);
  expect(resendEmail).not.toHaveBeenCalled();
});

it('envia por WhatsApp com o telefone do cliente confirmado', async () => {
  const user = userEvent.setup();
  const { onNotify } = renderSheet();

  await user.click(screen.getByRole('button', { name: 'Enviar por WhatsApp' }));
  const input = screen.getByLabelText(/Destinatário/) as HTMLInputElement;
  expect(input.value).toBe('(11) 99999-8888');

  await user.click(screen.getByRole('button', { name: 'Enviar' }));
  await waitFor(() => expect(resendWhatsApp).toHaveBeenCalledWith('inv-1', '(11) 99999-8888'));
  await waitFor(() =>
    expect(onNotify).toHaveBeenCalledWith(
      'Nota enviada por WhatsApp para (11) 99999-8888.',
      'success'
    )
  );
});

it('desabilita o WhatsApp com explicação enquanto a conexão é verificada e quando está desconectado', async () => {
  // Ainda verificando: botão desabilitado com a explicação.
  getWhatsAppStatus.mockReturnValue(new Promise(() => undefined));
  renderSheet();
  expect(screen.getByRole('button', { name: 'Enviar por WhatsApp' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Enviar por WhatsApp' })).toHaveAttribute(
    'title',
    'Verificando a conexão do WhatsApp…'
  );
});

it('WhatsApp desconectado deixa o botão desabilitado com instrução de conexão', async () => {
  getWhatsAppStatus.mockResolvedValue({
    status: 'disconnected',
    connected: false,
    method: 'qr',
    qrcodeBase64: null,
    pairingCode: null,
  });
  renderSheet();

  const button = await waitFor(() => {
    const el = screen.getByRole('button', { name: 'Enviar por WhatsApp' });
    expect(el).toHaveAttribute(
      'title',
      'Conecte o WhatsApp do salão em Configurações para enviar mensagens.'
    );
    return el;
  });
  expect(button).toBeDisabled();
  expect(resendWhatsApp).not.toHaveBeenCalled();
});

it('nota que não está emitida não pode ser reenviada e não consulta o WhatsApp', async () => {
  renderSheet({ status: 'PROCESSING', number: null, issuedAt: null });

  const emailBtn = screen.getByRole('button', { name: 'Reenviar por e-mail' });
  const whatsappBtn = screen.getByRole('button', { name: 'Enviar por WhatsApp' });
  expect(emailBtn).toBeDisabled();
  expect(emailBtn).toHaveAttribute('title', 'Só notas emitidas podem ser reenviadas.');
  expect(whatsappBtn).toBeDisabled();
  expect(whatsappBtn).toHaveAttribute('title', 'Só notas emitidas podem ser reenviadas.');
  expect(getWhatsAppStatus).not.toHaveBeenCalled();
});

it('erro do servidor vira toast de erro e mantém o diálogo aberto', async () => {
  const user = userEvent.setup();
  resendEmail.mockRejectedValue(
    new Error('Limite de reenvios atingido (5 por canal a cada 24 h).')
  );
  const { onNotify } = renderSheet();

  await user.click(screen.getByRole('button', { name: 'Reenviar por e-mail' }));
  await user.click(screen.getByRole('button', { name: 'Enviar' }));

  await waitFor(() =>
    expect(onNotify).toHaveBeenCalledWith(
      'Limite de reenvios atingido (5 por canal a cada 24 h).',
      'error'
    )
  );
  expect(screen.getByRole('alertdialog')).toBeInTheDocument();
});

it('Voltar fecha a confirmação sem enviar nada', async () => {
  const user = userEvent.setup();
  renderSheet();

  await user.click(screen.getByRole('button', { name: 'Reenviar por e-mail' }));
  await user.click(screen.getByRole('button', { name: 'Voltar' }));

  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  expect(resendEmail).not.toHaveBeenCalled();
  expect(resendWhatsApp).not.toHaveBeenCalled();
});

it('cancelamento pendente (pedido registrado) mostra o selo "Cancelando" e o aviso da fila', async () => {
  await act(async () => {
    renderSheet({ cancelPending: true, cancelStage: 'REQUESTED' });
  });

  expect(screen.getByText('Cancelando')).toBeInTheDocument();
  expect(
    screen.getByText(/Cancelamento solicitado ao município — aguardando o início da análise/)
  ).toBeInTheDocument();
  // Com pedido em andamento não há botão de cancelar de novo.
  expect(screen.queryByRole('button', { name: 'Cancelar nota' })).not.toBeInTheDocument();
});

it('cancelamento em análise pelo município tem aviso próprio (nota segue válida)', async () => {
  await act(async () => {
    renderSheet({ cancelPending: true, cancelStage: 'ANALYSIS' });
  });

  expect(screen.getByText('Cancelando')).toBeInTheDocument();
  expect(
    screen.getByText(
      /O município está analisando o pedido de cancelamento\. A nota continua válida até a decisão/
    )
  ).toBeInTheDocument();
});

it('cancelamento aprovado exibe a data da decisão e o motivo', () => {
  renderSheet({
    status: 'CANCELED',
    cancelPending: false,
    cancelStage: null,
    canceledAt: '2026-12-10T15:30:00Z',
    cancelReason: 'Cliente desistiu do serviço',
  });

  expect(screen.getByText('Cancelada')).toBeInTheDocument();
  expect(screen.getByText(/Cancelamento aprovado em \d{2}\/\d{2}\/\d{4}/)).toBeInTheDocument();
  expect(screen.getByText(/Cliente desistiu do serviço/)).toBeInTheDocument();
});

it('nota sem valor fiscal (homologação/simulada) exibe o aviso no detalhe', async () => {
  await act(async () => {
    renderSheet({ homologationNotice: true });
  });

  expect(screen.getByText(/Sem valor fiscal/)).toBeInTheDocument();
  expect(screen.getByText(/modo de teste/)).toBeInTheDocument();
});
