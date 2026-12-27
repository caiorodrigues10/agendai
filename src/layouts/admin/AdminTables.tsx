/**
 * No celular as tabelas do painel viram cartões (admin.css). Aqui cada célula
 * recebe o título da sua coluna, sem precisar editar tela por tela.
 */
import { useEffect } from 'react';

function label(table: HTMLTableElement) {
  const heads = Array.from(table.tHead?.rows[0]?.cells ?? [], (th) => th.textContent?.trim() ?? '');
  if (!heads.length) return;
  table.dataset.cards = '';
  for (const body of Array.from(table.tBodies)) {
    for (const row of Array.from(body.rows)) {
      Array.from(row.cells).forEach((cell, i) => {
        // Célula que ocupa várias colunas (ex.: "nada encontrado") fica sem rótulo.
        const text = cell.colSpan > 1 ? '' : heads[i];
        if (text && cell.dataset.label !== text) cell.dataset.label = text;
      });
    }
  }
}

export function AdminTables() {
  useEffect(() => {
    const run = () => document.querySelectorAll('table').forEach(label);
    run();
    const observer = new MutationObserver(run);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return null;
}
