import { describe, expect, it } from 'vitest';
import { describeCertificateExpiry, formatSpDate, UNREADABLE_MESSAGE } from './certificateExpiry';

/** Referência fixa: 2026-06-01 12:00 UTC = 2026-06-01 09:00 em São Paulo. */
const NOW = new Date('2026-06-01T12:00:00.000Z');

describe('formatSpDate', () => {
  it('formata no fuso America/Sao_Paulo, não no do navegador', () => {
    // 01/01/2030 01:00 UTC = 31/12/2029 22:00 em SP.
    expect(formatSpDate('2030-01-01T01:00:00.000Z')).toBe('31/12/2029');
    expect(formatSpDate('2026-06-01T12:00:00.000Z')).toBe('01/06/2026');
  });
});

describe('describeCertificateExpiry', () => {
  it('sem data ou com data ilegível pede novo envio', () => {
    expect(describeCertificateExpiry(null, NOW)).toEqual({
      kind: 'unreadable',
      message: UNREADABLE_MESSAGE,
    });
    expect(describeCertificateExpiry('nao-e-data', NOW)).toEqual({
      kind: 'unreadable',
      message: UNREADABLE_MESSAGE,
    });
    expect(describeCertificateExpiry('', NOW)).toEqual({
      kind: 'unreadable',
      message: UNREADABLE_MESSAGE,
    });
  });

  it('certificado vencido é recusado com a data e o pedido de novo envio', () => {
    const state = describeCertificateExpiry('2026-05-20T12:00:00.000Z', NOW);
    expect(state.kind).toBe('expired');
    expect(state.message).toContain('vencido em 20/05/2026');
    expect(state.message).toContain('Envie um certificado digital A1 novo');
  });

  it('vencido hoje (momento já passado) conta como vencido, não como "vence hoje"', () => {
    const state = describeCertificateExpiry('2026-06-01T08:00:00.000Z', NOW); // 05:00 em SP
    expect(state.kind).toBe('expired');
  });

  it('avisa em amarelo com 30 dias ou menos', () => {
    const trintaDias = describeCertificateExpiry('2026-07-01T12:00:00.000Z', NOW);
    expect(trintaDias.kind).toBe('expiring');
    expect(trintaDias).toMatchObject({ daysLeft: 30, message: 'Vence em 01/07/2026 (faltam 30 dias).' });

    const dezDias = describeCertificateExpiry('2026-06-11T12:00:00.000Z', NOW);
    expect(dezDias.kind).toBe('expiring');
    expect(dezDias).toMatchObject({ daysLeft: 10, message: 'Vence em 11/06/2026 (faltam 10 dias).' });

    const umDia = describeCertificateExpiry('2026-06-02T12:00:00.000Z', NOW);
    expect(umDia).toMatchObject({ kind: 'expiring', daysLeft: 1, message: 'Vence em 02/06/2026 (falta 1 dia).' });

    const mesmoDia = describeCertificateExpiry('2026-06-01T20:00:00.000Z', NOW); // 17:00 em SP
    expect(mesmoDia).toMatchObject({ kind: 'expiring', daysLeft: 0, message: 'Vence em 01/06/2026 (vence hoje).' });
  });

  it('acima de 30 dias fica neutro, sem aviso', () => {
    const state = describeCertificateExpiry('2026-07-02T12:00:00.000Z', NOW);
    expect(state.kind).toBe('ok');
    expect(state).toMatchObject({ daysLeft: 31, message: 'Vence em 02/07/2026 (faltam 31 dias).' });
  });

  it('conta os dias pelo calendário de SP, não por horas corridas', () => {
    // Agora: 31/05 23:00 em SP (01/06 02:00 UTC). Vence 30/06 23:00 em SP.
    const agora = new Date('2026-06-01T02:00:00.000Z');
    const state = describeCertificateExpiry('2026-07-01T01:00:00.000Z', agora);
    // 31/05 → 30/06 = 30 dias de calendário em SP (em UTC seriam 29 dias corridos).
    expect(state).toMatchObject({ kind: 'expiring', daysLeft: 30 });
  });
});
