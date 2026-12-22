/// <reference types="vitest/globals" />
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AppointmentScheduler } from './AppointmentScheduler';
import { schedule, services, settings, staff } from './storyFixtures';
import { ApiError } from '../../infra/apiClient';
import type { AppointmentFormData } from '../../schemas';

type OnBook = (data: AppointmentFormData) => Promise<unknown>;

function renderScheduler(onBook: OnBook, onDateChange = vi.fn()) {
  render(
    <AppointmentScheduler
      services={services}
      staff={staff}
      settings={{ ...settings, schedule: schedule.map(day => ({ ...day, isOpen: true })) }}
      occupancy={[]}
      availableSlots={['10:00']}
      barbershopId="11111111-1111-4111-8111-111111111111"
      onBook={onBook}
      onDateChange={onDateChange}
    />
  );
  return onDateChange;
}

/** Escolhe dia, serviço e horário e preenche os dados pessoais. */
function fillBookingForm() {
  const card = document.querySelector('[data-day-card]') as HTMLElement;
  fireEvent.click(card);
  fireEvent.click(screen.getByRole('button', { name: /Corte \+ Barba/ }));
  fireEvent.click(screen.getByRole('button', { name: '10:00' }));
  fireEvent.change(screen.getByPlaceholderText('Seu nome completo'), {
    target: { value: 'Cliente Teste' },
  });
  fireEvent.change(screen.getByPlaceholderText('WhatsApp (11) 99999-9999'), {
    target: { value: '11987654321' },
  });
}

function submitButton() {
  return screen.getByRole('button', { name: /Confirmar Agendamento|Verifique a reserva/ });
}

describe('AppointmentScheduler — resultado da reserva (U04)', () => {
  it('toque duplo durante o envio gera uma única reserva e confirma com resumo e gerenciar', async () => {
    let finish!: (value: { manageToken: string }) => void;
    const onBook = vi
      .fn<OnBook>()
      .mockImplementation(() => new Promise(resolve => (finish = resolve)));
    renderScheduler(onBook);
    fillBookingForm();

    fireEvent.click(submitButton());
    expect(await screen.findByRole('button', { name: 'Confirmando agendamento…' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmando agendamento…' }));
    expect(onBook).toHaveBeenCalledTimes(1);

    finish({ manageToken: 'token-e2e' });
    expect(await screen.findByRole('heading', { name: 'Agendamento Confirmado!' })).toBeVisible();
    expect(screen.getByText(/Corte \+ Barba/)).toBeVisible();
    const manage = screen.getByRole('link', { name: /Remarcar ou cancelar/ });
    expect(manage).toHaveAttribute('href', '/agendamento/gerenciar#token=token-e2e');
    expect(onBook).toHaveBeenCalledTimes(1);
  });

  it('falha de rede vira confirmação incerta: preserva campos, não reenvia ao reconectar e só libera após verificar', async () => {
    const onBook = vi
      .fn<OnBook>()
      .mockRejectedValueOnce(new ApiError('Failed to fetch', 0, 'NETWORK_ERROR'))
      .mockResolvedValueOnce({ manageToken: 'token-e2e' });
    renderScheduler(onBook);
    fillBookingForm();

    fireEvent.click(submitButton());

    expect(await screen.findByText(/Não conseguimos confirmar se o agendamento foi registrado/)).toBeVisible();
    expect(screen.getByPlaceholderText('Seu nome completo')).toHaveValue('Cliente Teste');
    expect(screen.getByPlaceholderText('WhatsApp (11) 99999-9999')).toHaveValue('(11) 98765-4321');
    expect(submitButton()).toBeDisabled();
    expect(onBook).toHaveBeenCalledTimes(1);

    // Reconexão não reenvia sozinha (sem retry automático).
    fireEvent(window, new Event('online'));
    await waitFor(() => expect(onBook).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole('button', { name: 'Confirmei que a reserva não existe' }));
    expect(submitButton()).toBeEnabled();
    fireEvent.click(submitButton());
    expect(await screen.findByRole('heading', { name: 'Agendamento Confirmado!' })).toBeVisible();
    expect(onBook).toHaveBeenCalledTimes(2);
  });

  it('conflito de horário (409) é explícito, preserva os dados e apenas atualiza a disponibilidade', async () => {
    const onBook = vi
      .fn<OnBook>()
      .mockRejectedValueOnce(new ApiError('Horário ocupado', 409, 'SLOT_TAKEN'));
    const onDateChange = renderScheduler(onBook);
    fillBookingForm();
    const dateCallsBefore = onDateChange.mock.calls.length;

    fireEvent.click(submitButton());

    expect(await screen.findByText(/Esse horário não está mais disponível/)).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Agendamento Confirmado!' })).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText('Seu nome completo')).toHaveValue('Cliente Teste');
    expect(submitButton()).toBeEnabled();
    expect(onBook).toHaveBeenCalledTimes(1);
    expect(onDateChange.mock.calls.length).toBe(dateCallsBefore + 1);
  });

  it('erro de validação do servidor (400) orienta conferir os campos sem perder o preenchimento', async () => {
    const onBook = vi.fn<OnBook>().mockRejectedValueOnce(new ApiError('Dados inválidos', 400));
    renderScheduler(onBook);
    fillBookingForm();

    fireEvent.click(submitButton());

    expect(await screen.findByText(/Confira as informações|Dados inválidos/)).toBeVisible();
    expect(screen.getByPlaceholderText('Seu nome completo')).toHaveValue('Cliente Teste');
    expect(screen.queryByText(/Não conseguimos confirmar/)).not.toBeInTheDocument();
    expect(submitButton()).toBeEnabled();
    expect(onBook).toHaveBeenCalledTimes(1);
  });

  it('campo inválido no cliente não chama a reserva e anuncia a conferência', async () => {
    const onBook = vi.fn<OnBook>().mockResolvedValue({ manageToken: 'token-e2e' });
    renderScheduler(onBook);
    const card = document.querySelector('[data-day-card]') as HTMLElement;
    fireEvent.click(card);

    fireEvent.click(submitButton());

    expect(await screen.findByText(/Confira os campos do agendamento/)).toBeVisible();
    expect(onBook).not.toHaveBeenCalled();
  });
});
