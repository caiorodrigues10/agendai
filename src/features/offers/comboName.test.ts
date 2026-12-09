import { buildSuggestedComboName, COMBO_NAME_MAX_LENGTH } from './comboName';

describe('buildSuggestedComboName', () => {
  it('não sugere nome sem serviços marcados', () => {
    expect(buildSuggestedComboName([])).toBe('');
    expect(buildSuggestedComboName(['   '])).toBe('');
  });

  it('junta os serviços na ordem marcada com " + "', () => {
    expect(buildSuggestedComboName(['Corte', 'Barba'])).toBe('Corte + Barba');
    expect(buildSuggestedComboName(['Barba', 'Corte'])).toBe('Barba + Corte');
    expect(buildSuggestedComboName(['Corte', 'Barba', 'Luzes'])).toBe('Corte + Barba + Luzes');
  });

  it('ignora nomes vazios e espaços', () => {
    expect(buildSuggestedComboName(['Corte', '', '  '])).toBe('Corte');
    expect(buildSuggestedComboName([' Corte '])).toBe('Corte');
  });

  it('corta no último " + " inteiro quando passa do limite (sem reticências)', () => {
    // 48 + 3 + 48 = 99 (cabe); o terceiro serviço estoura o limite.
    const nome = 'X'.repeat(48);
    const sugestao = buildSuggestedComboName([nome, nome, nome]);

    expect(sugestao).toBe(`${nome} + ${nome}`);
    expect(sugestao).toHaveLength(99);
    expect(sugestao).not.toContain('…');
  });

  it('mantém só os serviços inteiros que cabem quando um é grande demais', () => {
    const nome = 'X'.repeat(60);
    const sugestao = buildSuggestedComboName([nome, nome]);

    expect(sugestao).toBe(nome);
    expect(sugestao.endsWith(' + ')).toBe(false);
  });

  it('corta o texto quando um único serviço já estoura o limite', () => {
    const nome = 'Y'.repeat(COMBO_NAME_MAX_LENGTH + 20);
    const sugestao = buildSuggestedComboName([nome]);

    expect(sugestao).toHaveLength(COMBO_NAME_MAX_LENGTH);
    expect(sugestao).not.toContain('…');
  });
});
