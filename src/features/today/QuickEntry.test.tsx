/// <reference types="vitest/globals" />
import { fireEvent, render, screen } from '@testing-library/react';
import { QuickEntry } from './QuickEntry';

vi.mock('../../contexts/BarbershopContext', () => ({
  useBarbershop: () => ({
    services: [{ id: 's1', name: 'Corte', active: true }],
    staff: [],
    settings: null,
  }),
}));
vi.mock('../../contexts/SchedulingContext', () => ({
  useScheduling: () => ({ availability: [], bookAppointment: vi.fn(), loadAvailability: vi.fn() }),
}));
vi.mock('../../hooks/useSegmentLabels', () => ({
  useSegmentLabels: () => ({
    labels: { client: 'cliente', service: 'serviço', professional: 'profissional' },
  }),
}));

const props = {
  modes: ['queue' as const],
  resetKey: 0,
  onJoin: vi.fn(),
  onClose: vi.fn(),
  onMoreOptions: vi.fn(),
  onNotify: vi.fn(),
};

describe('QuickEntry (modal)', () => {
  it('só aparece quando aberto', () => {
    render(<QuickEntry {...props} open={false} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('criança entra com o telefone do responsável e o nome vinculado', async () => {
    const onJoin = vi.fn().mockResolvedValue(undefined);
    render(<QuickEntry {...props} open onJoin={onJoin} />);
    fireEvent.click(screen.getByRole('button', { name: 'Criança' }));
    fireEvent.change(screen.getByLabelText('Nome do responsável'), { target: { value: 'Maria Souza' } });
    fireEvent.change(screen.getByLabelText('Nome da criança'), { target: { value: 'Pedro' } });
    expect(screen.queryByLabelText(/WhatsApp do adulto/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Corte' }));
    fireEvent.click(screen.getByRole('button', { name: 'Colocar na fila' }));
    await vi.waitFor(() =>
      expect(onJoin).toHaveBeenCalledWith('Pedro (resp. Maria)', '00000000000', 's1', true, undefined)
    );
  });

  it('envia pelo botão do rodapé e fecha quando o cliente entra na fila', async () => {
    const onJoin = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    const view = render(<QuickEntry {...props} open onJoin={onJoin} onClose={onClose} />);
    fireEvent.change(screen.getByLabelText('Nome do cliente'), { target: { value: 'Maria Souza' } });
    fireEvent.click(screen.getByRole('button', { name: 'Corte' }));
    fireEvent.click(screen.getByRole('button', { name: 'Colocar na fila' }));
    await vi.waitFor(() => expect(onJoin).toHaveBeenCalled());
    expect(onClose).not.toHaveBeenCalled();
    view.rerender(<QuickEntry {...props} open onJoin={onJoin} onClose={onClose} resetKey={1} />);
    expect(onClose).toHaveBeenCalled();
  });
});