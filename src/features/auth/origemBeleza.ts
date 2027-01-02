/** Lembra, só nesta aba, que a pessoa veio das páginas de beleza. */
const CHAVE = 'agendaja:origem-beleza';

export function lembrarOrigem(path: string, rosa: boolean) {
  try {
    if (rosa) window.sessionStorage.setItem(CHAVE, '1');
    else if (path === '/') window.sessionStorage.removeItem(CHAVE);
  } catch {
    /* sem armazenamento: vale o ?origem=beleza ou o segmento escolhido */
  }
}

export function veioDeBeleza(search: string): boolean {
  if (new URLSearchParams(search).get('origem') === 'beleza') return true;
  try {
    return window.sessionStorage.getItem(CHAVE) === '1';
  } catch {
    return false;
  }
}
