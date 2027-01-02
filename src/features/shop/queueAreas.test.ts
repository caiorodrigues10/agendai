import { describe, expect, it } from 'vitest';
import type { Service } from '../../types';
import { areaOfService, toGlobalInsertAt, waitForArea } from './queueAreas';

const services = [{ id: 'unha' }, { id: 'cilios', area: 'LASH' }] as Service[];

describe('fila por modalidade', () => {
  it('usa a modalidade do serviço ou a principal do salão', () => {
    expect(areaOfService('cilios', services, 'NAIL_STUDIO')).toBe('LASH');
    expect(areaOfService('unha', services, 'NAIL_STUDIO')).toBe('NAILS');
    expect(areaOfService('unha', services, 'BEAUTY_STUDIO')).toBe('OTHER');
  });

  it('converte a posição da aba para a fila geral', () => {
    const all = ['n1', 'l1', 'n2', 'l2', 'n3'];
    const nails = ['n1', 'n2', 'n3'];
    expect(toGlobalInsertAt(all, nails, 'n3', 0)).toBe(0);
    expect(toGlobalInsertAt(all, nails, 'n3', 1)).toBe(2);
    expect(toGlobalInsertAt(all, nails, 'n1', 2)).toBe(4);
    expect(toGlobalInsertAt(all, ['l1', 'l2'], 'l1', 1)).toBe(3);
  });
});

describe('espera com a dona', () => {
  it('conta a dona sem modalidade marcada junto com a equipe', () => {
    const line = [{ status: 'waiting', serviceId: 'unha' }];
    const staff = [
      { id: 'dona', serviceAreas: [], role: 'OWNER' },
      { id: 'ana', serviceAreas: ['NAILS'], role: 'EMPLOYEE' },
    ];
    expect(waitForArea(line, services, 'NAIL_STUDIO', staff, 'NAILS')).toBe(0);
  });
});
