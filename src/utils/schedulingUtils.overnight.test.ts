/// <reference types="vitest/globals" />
import type { ShopSettings } from '../types';
import {
  generateTimeSlots,
  getDayTimeSlots,
  getOvernightTailSlots,
  isOvernightSchedule,
  isShopDayClosed,
} from './schedulingUtils';

const DAY_NAMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

/** Semana toda 09:00–19:00, exceto os ajustes informados (índice 0 = domingo). */
function makeSchedule(overrides: Record<number, Partial<ShopSettings['schedule'][number]>> = {}) {
  return DAY_NAMES.map((dayName, index) => ({
    dayName,
    isOpen: true,
    openTime: '09:00',
    closeTime: '19:00',
    ...(overrides[index] ?? {}),
  })) as ShopSettings['schedule'];
}

// 2026-09-03 = quinta-feira, 2026-09-04 = sexta-feira, 2026-09-05 = sábado
const thursday = new Date('2026-09-03T12:00:00');
const friday = new Date('2026-09-04T12:00:00');
const saturday = new Date('2026-09-05T12:00:00');

describe('expediente que passa da meia-noite', () => {
  const schedule = makeSchedule({ 4: { closeTime: '01:00' } }); // quinta 09:00–01:00

  it('isOvernightSchedule', () => {
    expect(isOvernightSchedule({ openTime: '09:00', closeTime: '01:00' })).toBe(true);
    expect(isOvernightSchedule({ openTime: '09:00', closeTime: '19:00' })).toBe(false);
    expect(isOvernightSchedule({ openTime: '09:00', closeTime: '09:00' })).toBe(false);
  });

  it('generateTimeSlots mantém o comportamento para expediente normal', () => {
    expect(generateTimeSlots('09:00', '11:00')).toEqual(['09:00', '09:30', '10:00', '10:30']);
    expect(generateTimeSlots('09:00', '10:00', 15)).toEqual(['09:00', '09:15', '09:30', '09:45']);
  });

  it('generateTimeSlots vai até 24:00 quando o expediente passa da meia-noite', () => {
    const slots = generateTimeSlots('22:00', '01:00');
    expect(slots).toEqual(['22:00', '22:30', '23:00', '23:30']);
  });

  it('quinta: horários vão da abertura até 23:30', () => {
    const slots = getDayTimeSlots(thursday, schedule);
    expect(slots[0]).toBe('09:00');
    expect(slots[slots.length - 1]).toBe('23:30');
  });

  it('sexta: começa com a madrugada de quinta (00:00 e 00:30) e depois o expediente de sexta', () => {
    const slots = getDayTimeSlots(friday, schedule);
    expect(slots.slice(0, 3)).toEqual(['00:00', '00:30', '09:00']);
    expect(slots).not.toContain('01:00');
    expect(slots[slots.length - 1]).toBe('18:30');
  });

  it('getOvernightTailSlots devolve só a madrugada', () => {
    expect(getOvernightTailSlots(friday, schedule)).toEqual(['00:00', '00:30']);
    expect(getOvernightTailSlots(thursday, schedule)).toEqual([]);
  });

  it('sábado fechado mas com madrugada herdada de sexta não é "dia fechado"', () => {
    const withFridayOvernight = makeSchedule({ 5: { closeTime: '01:00' }, 6: { isOpen: false } });
    expect(isShopDayClosed(saturday, { schedule: withFridayOvernight } as ShopSettings)).toBe(false);
    expect(getDayTimeSlots(saturday, withFridayOvernight)).toEqual(['00:00', '00:30']);
  });

  it('dia fechado sem madrugada herdada continua fechado', () => {
    const closedSaturday = makeSchedule({ 6: { isOpen: false } });
    expect(isShopDayClosed(saturday, { schedule: closedSaturday } as ShopSettings)).toBe(true);
    expect(getDayTimeSlots(saturday, closedSaturday)).toEqual([]);
  });

  it('sem expediente overnight, a grade do dia não muda', () => {
    const normal = makeSchedule();
    expect(getDayTimeSlots(friday, normal)[0]).toBe('09:00');
    expect(getDayTimeSlots(friday, normal).slice(-1)[0]).toBe('18:30');
  });
});
