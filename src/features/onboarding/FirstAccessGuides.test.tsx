import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FirstAccessGuides } from './FirstAccessGuides';

vi.mock('./WhatsAppSetupGuide', () => ({ ANIMATIONS: '', WhatsAppSetupGuide: () => <p>guia whatsapp</p> }));

describe('FirstAccessGuides', () => {
  beforeEach(() => localStorage.clear());

  it('mostra serviços, depois combo e só então WhatsApp', () => {
    const onNavigate = vi.fn();
    render(
      <FirstAccessGuides barbershopId="s" businessSegment="BARBERSHOP" onNavigate={onNavigate} onConfigureWhatsApp={vi.fn()} />
    );
    expect(screen.queryByText('guia whatsapp')).toBeNull();
    fireEvent.click(screen.getByText('Ver meus serviços'));
    expect(onNavigate).toHaveBeenCalledWith('services');
    fireEvent.click(screen.getByText('Criar um combo'));
    expect(onNavigate).toHaveBeenCalledWith('offers');
    expect(screen.getByText('guia whatsapp')).toBeTruthy();
  });

  it('com a configuração encerrada, mantém só o WhatsApp', () => {
    render(
      <FirstAccessGuides barbershopId="s" businessSegment="BARBERSHOP" onlyWhatsApp onNavigate={vi.fn()} onConfigureWhatsApp={vi.fn()} />
    );
    expect(screen.queryByText('Ver meus serviços')).toBeNull();
    expect(screen.getByText('guia whatsapp')).toBeTruthy();
  });
});
