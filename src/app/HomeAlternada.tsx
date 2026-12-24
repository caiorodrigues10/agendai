import React, { Suspense, lazy } from 'react';

// A cada carregamento do site, a página inicial troca entre a nova e a clássica.
const Nova = lazy(() => import('../pages/HomePage'));
const Classica = lazy(() => import('../pages/LandingPage'));
const CHAVE = 'agendaja:pagina-inicial';

// Decidido uma vez por carregamento: navegar pelo site e voltar ao início não troca.
let escolha: 'nova' | 'classica' | undefined;
const escolher = () => {
  if (escolha) return escolha;
  escolha = 'nova';
  try {
    if (localStorage.getItem(CHAVE) === 'nova') escolha = 'classica';
    localStorage.setItem(CHAVE, escolha);
  } catch {
    // armazenamento bloqueado: fica na página nova
  }
  return escolha;
};

const HomeAlternada: React.FC = () => {
  const Pagina = escolher() === 'nova' ? Nova : Classica;
  return (
    <Suspense fallback={null}>
      <Pagina />
    </Suspense>
  );
};

export default HomeAlternada;
