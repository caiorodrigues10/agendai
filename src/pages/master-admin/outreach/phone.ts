// Espelha normalizeLeadPhone do back-end, só para avisar antes de salvar.
const DDD = /^(1[1-9]|2[12478]|3[1-578]|4[1-9]|5[1345]|6[1-9]|7[134579]|8[1-9]|9[1-9])$/;

export function isValidPhone(raw: string): boolean {
  let digits = raw.replace(/\D/g, '').replace(/^0+/, '');
  if (digits.length === 10 || digits.length === 11) digits = `55${digits}`;
  if (!digits.startsWith('55') || digits.length < 12 || digits.length > 13) return false;
  const subscriber = digits.slice(4);
  return DDD.test(digits.slice(2, 4)) && (subscriber.length === 9 ? subscriber.startsWith('9') : /^[6-9]/.test(subscriber));
}

export function parseList(text: string) {
  return text.split(/\r?\n/).filter((line) => line.trim()).map((line) => {
    const fields = line.split(/[;,\t]/).map((f) => f.trim()).filter(Boolean);
    const phone = fields.find((f) => f.replace(/\D/g, '').length >= 10) ?? '';
    const name = fields.find((f) => f !== phone && /[A-Za-zÀ-ÿ]/.test(f)) ?? '';
    return { line, name, phone, valid: isValidPhone(phone) };
  });
}
