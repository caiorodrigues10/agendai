/// <reference types="vitest/globals" />
import {
  availabilityKey,
  calendarDateKey,
  isSlotAvailable,
  mapAppointmentFromApi,
  mapStaffFromApi,
} from './schedulingUtils';

describe('isSlotAvailable', () => {
  it('qualquer profissional: indisponível se staffCount=0', () => {
    expect(isSlotAvailable('10:00', 'any', [], 0)).toBe(false);
  });

  it('qualquer profissional: livre se ocupação < staffCount', () => {
    expect(
      isSlotAvailable('10:00', 'any', [{ time: '10:00', staffId: 's1', durationMinutes: 30 }], 2)
    ).toBe(true);
  });

  it('qualquer profissional: ocupado se todos busy', () => {
    expect(
      isSlotAvailable(
        '10:00',
        'any',
        [
          { time: '10:00', staffId: 's1', durationMinutes: 30 },
          { time: '10:00', staffId: 's2', durationMinutes: 30 },
        ],
        2
      )
    ).toBe(false);
  });

  it('profissional específico: bloqueado por booking sem staff', () => {
    expect(
      isSlotAvailable('10:00', 's1', [{ time: '10:00', staffId: null, durationMinutes: 30 }], 3)
    ).toBe(false);
  });
});

describe('isSlotAvailable — profissional já ocupado às 12:30', () => {
  const occupied = [{ time: '12:30', staffId: 'barber-x', durationMinutes: 30 }];

  it('bloqueia 12:30 para o mesmo profissional', () => {
    expect(isSlotAvailable('12:30', 'barber-x', occupied, 3)).toBe(false);
  });

  it('não bloqueia 12:30 para outro profissional', () => {
    expect(isSlotAvailable('12:30', 'barber-y', occupied, 3)).toBe(true);
  });

  it('combo de 60 min às 12:00 invade o agendamento das 12:30', () => {
    expect(isSlotAvailable('12:00', 'barber-x', occupied, 3, 30)).toBe(true);
    expect(isSlotAvailable('12:00', 'barber-x', occupied, 3, 60)).toBe(false);
  });

  it('combo de 60 min às 11:30 termina às 12:30 e cabe', () => {
    expect(isSlotAvailable('11:30', 'barber-x', occupied, 3, 60)).toBe(true);
  });

  it('qualquer profissional respeita a duração do combo', () => {
    expect(isSlotAvailable('12:00', 'any', occupied, 1, 60)).toBe(false);
    expect(isSlotAvailable('12:00', 'any', occupied, 1, 30)).toBe(true);
  });
});

describe('availabilityKey', () => {
  it('normaliza "qualquer profissional"', () => {
    expect(availabilityKey('2026-12-20')).toBe('2026-12-20|any');
    expect(availabilityKey('2026-12-20', 'any')).toBe('2026-12-20|any');
    expect(availabilityKey('2026-12-20', null)).toBe('2026-12-20|any');
    expect(availabilityKey('2026-12-20', 'barber-x')).toBe('2026-12-20|barber-x');
  });
});

describe('mapStaffFromApi', () => {
  it('mantém apenas as permissões de funcionário reconhecidas', () => {
    const staff = mapStaffFromApi({
      id: 'staff-1',
      name: 'Ana',
      email: 'ana@example.com',
      permissions: ['QUEUE_MANAGE', 'UNKNOWN', null, 123, 'FINANCE_VIEW'],
    });
    expect(staff.permissions).toEqual(['QUEUE_MANAGE', 'FINANCE_VIEW']);
  });
});

describe('mapAppointmentFromApi', () => {
  it('normaliza a data da API para o dia da agenda', () => {
    expect(calendarDateKey('2026-09-22T00:00:00.000Z')).toBe('2026-09-22');
    expect(calendarDateKey('2026-09-22')).toBe('2026-09-22');
    const mapped = mapAppointmentFromApi({
      id: 'a1',
      serviceId: 's1',
      customerName: 'Cliente',
      whatsapp: '11999999999',
      status: 'CHECKED_IN',
      staffId: null,
      createdAt: '2026-09-21T12:00:00.000Z',
      date: '2026-09-22T00:00:00.000Z',
      time: '10:00:00',
    });
    expect(mapped.date).toBe('2026-09-22');
    expect(mapped.time).toBe('10:00');
    expect(mapped.staffId).toBe('any');
    expect(mapped.status).toBe('checked_in');
    expect(mapped.createdAt).toBe(Date.parse('2026-09-21T12:00:00.000Z'));
  });
});
