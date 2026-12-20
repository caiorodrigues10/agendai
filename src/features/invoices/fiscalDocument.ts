export const fiscalDocument = (value: string) => value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();

// Mesmo cálculo do invoiceSchema do backend, inclusive para CNPJ alfanumérico.
export function validFiscalCnpj(value: string): boolean {
  const doc = fiscalDocument(value);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(doc) || /^(.)\1{13}$/.test(doc)) return false;
  return [12, 13].every(length => {
    let sum = 0;
    for (let i = 0; i < length; i++) {
      sum += (doc.charCodeAt(i) - 48) * (2 + ((length - i - 1) % 8));
    }
    const remainder = sum % 11;
    return Number(doc[length]) === (remainder < 2 ? 0 : 11 - remainder);
  });
}
