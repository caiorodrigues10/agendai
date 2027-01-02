import { describe, expect, it } from 'vitest';
import type { Service, StaffMember } from '../../types';
import { areasOf, staffForServices } from './areaFilter';

const service = (area?: 'HAIR' | 'LASH') => ({ id: area ?? 'x', area }) as Service;
const member = (id: string, serviceAreas?: Array<'HAIR' | 'LASH'>) => ({ id, serviceAreas }) as StaffMember;

describe('modalidades', () => {
  it('só lista as modalidades que têm serviço', () => {
    expect(areasOf([service('LASH'), service(), service('HAIR')])).toEqual(['HAIR', 'LASH']);
  });
  it('filtra profissionais pela modalidade do serviço', () => {
    const team = [member('todas'), member('cabelo', ['HAIR'])];
    expect(staffForServices(team, [service('LASH')]).map(m => m.id)).toEqual(['todas']);
    expect(staffForServices(team, [service()])).toHaveLength(2);
  });
});
