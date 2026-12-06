import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppointmentCancelDialog } from './AppointmentCancelDialog';
import { barbershopApi } from '../../infra/barbershopApi';
import { notificationsApi } from '../../infra/notificationsApi';
import type { Appointment } from '../../types';

vi.mock('../../infra/barbershopApi', () => ({
  barbershopApi: { getWhatsAppStatus: vi.fn() },
}));

vi.mock('../../infra/notificationsApi', () => ({
  notificationsApi: { getPreferences: vi.fn() },
}));

const getWhatsAppStatus = vi.mocked(barbershopApi.getWhatsAppStatus);
const getPreferences = vi.mocked(notificationsApi.getPreferences);

const appointment: Appointment = {
  id: 'appointment-test',
  customerName: 'Marina Souza',
  whatsapp: '11999999999',
  serviceId: 'service-1',
  staffId: 'staff-1',
  date: '2027-01-20',
  time: '14:30',
  createdAt: Date.now(),
  status: 'confirmed',
};

const connectedPreferences = [
  { channel: 'WHATSAPP' as const, type: 'APPOINTMENT_CANCELED', enabled: true },
];

function renderDialog(overrides: Partial<React.ComponentProps<typeof AppointmentCancelDialog>> = {}) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(
    <AppointmentCancelDialog
      open
      appointment={appointment}
      barbershopId="barbershop-1"
      onConfirm={onConfirm}
      onCancel={onCancel}
      {...overrides}
    />
  );
  return { onConfirm, onCancel };
}

beforeEach(() => {
  vi.clearAllMocks();
  getWhatsAppStatus.mockResolvedValue({
    status: 'open',
    connected: true,
    method: 'qr',
    qrcodeBase64: null,
    pairingCode: null,
  });
  getPreferences.mockResolvedValue(connectedPreferences);
});

it('pede o motivo com contador de 300 caracteres e envia o texto digitado', async () => {
  const user = userEvent.setup();
  const { onConfirm } = renderDialog();

  const textarea = screen.getByRole('textbox', { name: /Motivo/i });
  expect(textarea).toHaveAttribute('maxlength', '300');
  expect(screen.getByText('0/300 caracteres')).toBeInTheDocument();

  await user.type(textarea, 'Profissional indisponível');
  expect(screen.getByText('25/300 caracteres')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Cancelar agendamento' }));
  expect(onConfirm).toHaveBeenCalledWith('Profissional indisponível');
});

it('limita o motivo a 300 caracteres mesmo em colagem programática', async () => {
  const user = userEvent.setup();
  renderDialog();

  const textarea = screen.getByRole('textbox', { name: /Motivo/i });
  await user.click(textarea);
  await user.paste('x'.repeat(400));

  expect((textarea as HTMLTextAreaElement).value).toHaveLength(300);
  expect(screen.getByText('300/300 caracteres')).toBeInTheDocument();
});

it('promete o aviso por WhatsApp só com telefone, conexão e preferência ligada', async () => {
  renderDialog();

  expect(
    await screen.findByText('O cliente será avisado por WhatsApp.')
  ).toBeInTheDocument();
});

it('usa texto neutro quando o WhatsApp do salão não está conectado', async () => {
  getWhatsAppStatus.mockResolvedValue({
    status: 'disconnected',
    connected: false,
    method: null,
    qrcodeBase64: null,
    pairingCode: null,
  });
  renderDialog();

  expect(
    await screen.findByText(
      'O cliente poderá ser avisado por WhatsApp, se estiver configurado.'
    )
  ).toBeInTheDocument();
  expect(screen.queryByText('O cliente será avisado por WhatsApp.')).not.toBeInTheDocument();
});

it('usa texto neutro quando a preferência de aviso está desligada', async () => {
  getPreferences.mockResolvedValue([
    { channel: 'WHATSAPP', type: 'APPOINTMENT_CANCELED', enabled: false },
  ]);
  renderDialog();

  expect(
    await screen.findByText(
      'O cliente poderá ser avisado por WhatsApp, se estiver configurado.'
    )
  ).toBeInTheDocument();
});

it('usa texto neutro (e não consulta a API) quando o cliente não tem telefone', async () => {
  renderDialog({ appointment: { ...appointment, whatsapp: '' } });

  expect(
    await screen.findByText(
      'O cliente poderá ser avisado por WhatsApp, se estiver configurado.'
    )
  ).toBeInTheDocument();
  expect(getWhatsAppStatus).not.toHaveBeenCalled();
  expect(getPreferences).not.toHaveBeenCalled();
});

it('usa texto neutro quando a consulta da configuração falha', async () => {
  getWhatsAppStatus.mockRejectedValue(new Error('sem permissão'));
  renderDialog();

  expect(
    await screen.findByText(
      'O cliente poderá ser avisado por WhatsApp, se estiver configurado.'
    )
  ).toBeInTheDocument();
});

it('mostra o erro em role="alert" e mantém o diálogo aberto', async () => {
  renderDialog({ error: 'Não foi possível cancelar o agendamento.' });

  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent('Não foi possível cancelar o agendamento.');
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

it('bloqueia o envio duplicado e rotula o botão durante o carregamento', async () => {
  renderDialog({ loading: true });
  await screen.findByText('O cliente será avisado por WhatsApp.');

  const button = screen.getByRole('button', { name: 'Cancelando…' });
  expect(button).toBeDisabled();
  expect(screen.getByRole('textbox', { name: /Motivo/i })).toBeDisabled();
});

it('fecha com Esc quando não está carregando', async () => {
  const user = userEvent.setup();
  const { onCancel } = renderDialog();

  await user.keyboard('{Escape}');
  await waitFor(() => expect(onCancel).toHaveBeenCalled());
});

it('não fecha com Esc durante o carregamento', async () => {
  const user = userEvent.setup();
  const { onCancel } = renderDialog({ loading: true });

  await user.keyboard('{Escape}');
  expect(onCancel).not.toHaveBeenCalled();
});
