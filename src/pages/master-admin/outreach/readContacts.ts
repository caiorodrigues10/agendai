import { isValidPhone } from './phone';

export const ACCEPTED_FILES = '.xlsx,.csv,.tsv,.txt,.vcf';

const hasLetters = (value: string) => /[A-Za-zÀ-ÿ]/.test(value);
const digits = (value: string) => value.replace(/\D/g, '');
const clean = (value: string) => value.replace(/[;,\t\r\n]+/g, ' ').trim();

/** Linhas de planilha -> "nome;telefone". Usa o cabeçalho quando existe. */
function fromRows(rows: string[][]): string[] {
  const header = (rows[0] ?? []).map((cell) => cell.toLowerCase());
  const strongColumn = header.findIndex((h) => /tel|fone|celular|whats|phone/.test(h));
  // "Número" sozinho pode ser o do endereço: só vale se não houver coluna de telefone.
  const phoneColumn = strongColumn >= 0 ? strongColumn : header.findIndex((h) => /n[uú]mero/.test(h));
  const dddColumn = header.findIndex((h) => h.trim() === 'ddd');
  const nameColumn = header.findIndex((h) => /nome|name|cliente|contato/.test(h) && !/tel|fone|n[uú]mero/.test(h));
  const body = phoneColumn >= 0 ? rows.slice(1) : rows;

  return body.flatMap((cells) => {
    const phone =
      (phoneColumn >= 0 ? cells[phoneColumn] : undefined) ||
      cells.find((c) => isValidPhone(c)) ||
      cells.find((c) => digits(c).length >= 10);
    if (!phone) return [];
    const ddd = dddColumn >= 0 && digits(phone).length <= 9 ? digits(cells[dddColumn] ?? '') : '';
    const name = (nameColumn >= 0 ? cells[nameColumn] : undefined) || cells.find((c) => c !== phone && hasLetters(c)) || '';
    // O back-end aceita nomes de até 160 caracteres.
    return [`${clean(name).slice(0, 160)};${ddd}${clean(phone)}`];
  });
}

/** Contatos exportados do celular ou do Google (.vcf). */
function fromVcard(text: string): string[] {
  return text.split(/BEGIN:VCARD/i).flatMap((card) => {
    const lines = card.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
    const name = lines.find((l) => /^FN[;:]/i.test(l))?.replace(/^[^:]*:/, '') ?? '';
    const phones = lines.filter((l) => /^(item\d+\.)?TEL[;:]/i.test(l)).map((l) => l.replace(/^.*:/, ''));
    const phone = phones.find(isValidPhone) ?? phones[0];
    return phone ? [`${/ENCODING=QUOTED-PRINTABLE/i.test(card) && name.includes('=') ? '' : clean(name)};${clean(phone)}`] : [];
  });
}

/** O Excel em português costuma salvar CSV em Windows-1252. */
async function readText(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('windows-1252').decode(buffer);
  }
}

export async function readContacts(file: File): Promise<string[]> {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (extension === 'xlsx') {
    const { default: readXlsxFile } = await import('read-excel-file/browser');
    const sheets = await readXlsxFile(file);
    return sheets.flatMap((sheet) => fromRows(sheet.data.map((row) => row.map((cell) => String(cell ?? '').trim()))));
  }
  if (extension === 'vcf') return fromVcard(await readText(file));
  if (['csv', 'tsv', 'txt'].includes(extension)) {
    const text = await readText(file);
    return fromRows(text.split(/\r?\n/).filter((l) => l.trim()).map((l) => l.split(/[;,\t]/).map((c) => c.replace(/^"|"$/g, '').trim())));
  }
  throw new Error('Formato não aceito. Use .xlsx, .csv, .txt ou .vcf. Se for .xls ou .ods, salve como .xlsx.');
}
