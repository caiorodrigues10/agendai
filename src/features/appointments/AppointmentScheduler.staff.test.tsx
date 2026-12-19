/// <reference types="vitest/globals" />
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { AppointmentScheduler } from './AppointmentScheduler';
import { schedule, services, settings, staff } from './storyFixtures';
import type { StaffMember } from '../../types';

const team: StaffMember[] = [
  { ...staff[0], avatarUrl: 'https://cdn.exemplo.com/ana.jpg' },
  { ...staff[1], avatarUrl: null },
];

function renderScheduler() {
  render(
    <AppointmentScheduler
      services={services}
      staff={team}
      settings={{ ...settings, schedule: schedule.map(day => ({ ...day, isOpen: true })) }}
      occupancy={[]}
      availableSlots={['10:00']}
      barbershopId="11111111-1111-4111-8111-111111111111"
      onBook={vi.fn()}
    />
  );
}


function escolherPrimeiroDia() {
  const card = document.querySelector('[data-day-card]') as HTMLElement;
  fireEvent.click(card);
}

describe('AppointmentScheduler — escolha do profissional', () => {
  it('mostra "Qualquer um" selecionado e cada funcionário com foto e nome', () => {
    renderScheduler();
    escolherPrimeiroDia();

    expect(screen.getByRole('button', { name: /Qualquer um/ })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: /Ana Souza/ })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Ana Souza' })).toHaveAttribute(
      'src',
      'https://cdn.exemplo.com/ana.jpg'
    );
    // Sem foto: o avatar cai nas iniciais, mas o nome continua visível.
    expect(screen.getByRole('button', { name: /Bruno Lima/ })).toBeInTheDocument();
  });

  it('troca o profissional ao tocar e permite voltar para "Qualquer um"', () => {
    renderScheduler();
    escolherPrimeiroDia();

    fireEvent.click(screen.getByRole('button', { name: /Bruno Lima/ }));
    expect(screen.getByRole('button', { name: /Bruno Lima/ })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: /Qualquer um/ })).toHaveAttribute(
      'aria-pressed',
      'false'
    );

    fireEvent.click(screen.getByRole('button', { name: /Qualquer um/ }));
    expect(screen.getByRole('button', { name: /Qualquer um/ })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });
});
