import { describe, expect, it } from 'vitest';
import { fiscalSettingsSchema, issueInvoiceSchema } from './schemas';
import { maskDocumentForList } from './invoiceStatus';

const validItem = { description: 'Corte de cabelo', quantity: 1, unitAmount: 50 };

describe('issueInvoiceSchema', () => {
  it('preserva letras do CNPJ no cálculo e na máscara fiscal', () => {
    const input = { customerName: 'Cliente', items: [validItem] };
    const valid = 'ab.123.456/7800-26';
    expect(issueInvoiceSchema.safeParse({ ...input, customerDocument: valid }).success).toBe(true);
    expect(maskDocumentForList(valid)).toBe('AB.***.***/****-26');
    expect(issueInvoiceSchema.safeParse({ ...input, customerDocument: 'AB123456780027' }).success).toBe(false);
  });
  it('aceita consumidor final (sem documento)', () => {
    const r = issueInvoiceSchema.safeParse({ customerName: 'Maria', items: [validItem] });
    expect(r.success).toBe(true);
  });

  it('aceita CPF válido e rejeita inválido', () => {
    const ok = issueInvoiceSchema.safeParse({
      customerName: 'Maria',
      customerDocument: '529.982.247-25',
      items: [validItem],
    });
    const bad = issueInvoiceSchema.safeParse({
      customerName: 'Maria',
      customerDocument: '111.111.111-11',
      items: [validItem],
    });
    expect(ok.success).toBe(true);
    expect(bad.success).toBe(false);
  });

  it('exige ao menos um item e valor positivo', () => {
    expect(issueInvoiceSchema.safeParse({ customerName: 'Maria', items: [] }).success).toBe(false);
    expect(
      issueInvoiceSchema.safeParse({
        customerName: 'Maria',
        items: [{ ...validItem, unitAmount: 0 }],
      }).success
    ).toBe(false);
  });

  it('valida e-mail quando informado', () => {
    const r = issueInvoiceSchema.safeParse({
      customerName: 'Maria',
      customerEmail: 'nao-e-email',
      items: [validItem],
    });
    expect(r.success).toBe(false);
  });
});

describe('fiscalSettingsSchema', () => {
  const base = {
    legalName: 'Barbearia Navalha de Ouro LTDA',
    cnpj: '11.222.333/0001-81',
    municipalRegistration: '12345',
    taxRegime: 'MEI',
    serviceCode: '06.01',
    issRate: 2,
    city: 'São Paulo',
    state: 'sp',
  };

  it('aceita dados válidos e normaliza a UF', () => {
    const r = fiscalSettingsSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.state).toBe('SP');
  });

  it('rejeita CNPJ inválido e código de serviço fora do formato', () => {
    expect(fiscalSettingsSchema.safeParse({ ...base, cnpj: '11.111.111/1111-11' }).success).toBe(false);
    expect(fiscalSettingsSchema.safeParse({ ...base, serviceCode: '601' }).success).toBe(false);
  });
});

describe('maskDocumentForList', () => {
  it('mascara CPF, CNPJ e consumidor final', () => {
    expect(maskDocumentForList('52998224725')).toBe('529.***.***-25');
    expect(maskDocumentForList('11222333000181')).toBe('11.***.***/****-81');
    expect(maskDocumentForList(null)).toBe('Consumidor final');
  });
});
