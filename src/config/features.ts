/**
 * Feature flags do frontend.
 *
 * Fonte única da verdade: a variável `VITE_POSTS_ENABLED` injetada pelo Vite
 * no build (ou pelo `import.meta.env` em runtime, no dev server).
 *
 * Semântica (idêntica à flag `POSTS_ENABLED` do backend):
 *  - só `"true"` LIGA o módulo de Posts (Design v3);
 *  - `"false"`, a ausência da variável e qualquer outro valor mantêm o
 *    módulo DESLIGADO — o default do produto é "sem posts".
 *
 * A leitura é feita **na chamada** (não no import do módulo) de propósito:
 * assim os testes podem alternar a flag com `vi.stubEnv` sem recarregar
 * módulos, e o `vite.config.ts` (que roda fora do app) pode ler a mesma
 * fonte.
 */

/**
 * Converte o valor bruto da env em booleano.
 *
 * Só `"true"` (ignorando espaços em volta e caixa) liga. Qualquer outro
 * valor — inclusive `undefined`, `null`, `"1"`, `"yes"` — devolve `false`.
 */
export function parseFeatureFlag(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  return value.trim().toLowerCase() === 'true';
}

/**
 * O módulo de Posts (Design v3) está habilitado?
 *
 * Lê `import.meta.env.VITE_POSTS_ENABLED` a cada chamada. Quando a variável
 * não existe no build, o módulo fica DESLIGADO — é o default do produto.
 *
 * A forma `import.meta.env.VITE_POSTS_ENABLED` (sem optional chaining) é
 * obrigatória: é o padrão que o Vite substitui pelo valor literal no build.
 * Com `import.meta.env?.VITE_POSTS_ENABLED` o Vite substitui o objeto
 * `import.meta.env` inteiro — e um objeto vazio no build —, o que deixaria a
 * flag **sempre desligada** em produção.
 *
 * O `try/catch` cobre o uso fora do app (o `vite.config.ts` importa este
 * módulo no Node, onde `import.meta.env` não existe).
 */
export function isPostsEnabled(): boolean {
  try {
    return parseFeatureFlag(import.meta.env.VITE_POSTS_ENABLED);
  } catch {
    return false;
  }
}

/**
 * O gerador de artes do módulo de Posts (Design v3) está habilitado?
 *
 * Lê `import.meta.env.VITE_DESIGN_POSTS_ENABLED` a cada chamada (mesmo
 * motivo de `isPostsEnabled`: os testes alternam o modo com `vi.stubEnv`
 * sem recarregar módulos). É um sub-flag do módulo de Posts — sem
 * `VITE_POSTS_ENABLED` a tela de Posts nem existe; com ela DESLIGADA (default)
 * `/app/posts` vira "só Fotos" (envio da galeria do perfil), que é o estado
 * do produto hoje.
 */
export function isDesignPostsEnabled(): boolean {
  try {
    return parseFeatureFlag(import.meta.env.VITE_DESIGN_POSTS_ENABLED);
  } catch {
    return false;
  }
}
