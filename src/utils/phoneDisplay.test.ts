import { describe, expect, it } from 'vitest';
import { registeredPhone } from './phoneDisplay';

describe('Telefone sugerido pelo cadastro', () => {
  it.each([
    ['+55 (55) 91234-5678', '(55) 91234-5678'],
    ['55912345678', '(55) 91234-5678'],
    ['551732345678', '(17) 3234-5678'],
    ['(11) 98765-4321', '(11) 98765-4321'],
  ])('formata %s sem remover o DDD ou duplicar o código do país', (input, expected) => {
    expect(registeredPhone(input)).toBe(expected);
  });

  it.each([null, undefined, '', '00000000000', '11912', '119123456789', '55119123456789'])(
    'não sugere o valor ausente, incompleto ou inválido %s',
    input => {
      expect(registeredPhone(input)).toBe('');
    }
  );
});
