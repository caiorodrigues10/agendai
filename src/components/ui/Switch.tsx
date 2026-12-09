import React, { useEffect, useRef } from 'react';

/**
 * Interruptor binário reutilizável (`role="switch"`).
 *
 * Geometria e contraste medidos no DOM (Chromium, `getBoundingClientRect` e
 * cores computadas) — as correções em relação ao switch antigo dos cards de
 * ofertas:
 *
 *  · **Thumb ancorado**: `left-px top-px` dá a posição base (2 px da borda
 *    externa). Sem a âncora `left`, a posição estática do thumb absolutamente
 *    posicionado caía na linha vazia do botão (`text-align: center`) = centro
 *    da trilha, e o `translate` somava em cima — o thumb saía da trilha
 *    (42 → 62 px num layout de 44 px) no estado ligado e ficava encostado à
 *    direita no desligado.
 *  · **Caixa idêntica nos dois estados**: a borda existe sempre (`border-accent`
 *    quando ligado se mistura ao fundo `bg-accent`), então o padding-box —
 *    que é o containing block do thumb — mede 42×22 px nos dois estados.
 *  · **Thumb dentro da trilha**: desligado ocupa 2 → 22 px, ligado 22 → 42 px
 *    (translate-x-5 = 20 px), sempre 2 px de folga nas pontas, nos dois temas.
 *  · **Contraste ≥ 3:1 × a trilha nos 4 casos** (medido, WCAG 2.1):
 *    ligado usa `bg-accent-fg` (7,3:1 escuro / 6,4:1 claro) e desligado usa
 *    `bg-text-primary` (13,2:1 escuro / 14,3:1 claro). Nenhum token fixo
 *    passava nos 4 casos — o próprio design system inverte o par de cores
 *    entre os temas.
 *  · **Área de clique ≥ 44×44 px** pelo pseudo-elemento `before`, com ±2 px
 *    no eixo horizontal (o inset antigo de ±8 px encostava no botão
 *    "Editar"; ±1 px dava 44×46 "no papel", mas o hit-test do Chromium
 *    mede a borda de forma exclusiva e o passo inteiro do teste E2E lia
 *    43 px) e ±12 px no vertical → 46×46 px medidos, sem inflar a trilha.
 *  · Transição do thumb só em `translate`/cor, com curva de leve overshoot
 *    (assenta com um "tchan"); a trilha cede 5% ao toque (`active:scale-95`).
 *    `prefers-reduced-motion` é coberto globalmente em `styles/base.css`.
 *
 * O `<button>` nativo já aciona com **Espaço e Enter** e dispara `click`;
 * `busy` desabilita o controle (sem duplo clique) e marca `aria-busy`. Como
 * o `disabled` nativo derruba o foco para `<body>`, o componente devolve o
 * foco ao interruptor ao fim do ciclo — e só se o foco tiver ficado "perdido"
 * no body, para não roubar a navegação do usuário.
 */
export interface SwitchProps {
  checked: boolean;
  /** Acionamento (clique, Espaço ou Enter). */
  onToggle: () => void;
  /** Rótulo acessível: vira `aria-label` e `title`. */
  label: string;
  disabled?: boolean;
  /** Requisição em andamento: desabilita e marca `aria-busy`. */
  busy?: boolean;
}

export const Switch: React.FC<SwitchProps> = ({ checked, onToggle, label, disabled, busy }) => {
  const ref = useRef<HTMLButtonElement>(null);
  const restoreFocusRef = useRef(false);

  // O `disabled` nativo derruba o foco para <body> durante a requisição;
  // lembramos aqui (antes do estado de busy) que o foco estava no interruptor.
  const handleToggle = () => {
    restoreFocusRef.current = document.activeElement === ref.current;
    onToggle();
  };

  useEffect(() => {
    if (busy || !restoreFocusRef.current) return;
    restoreFocusRef.current = false;
    const active = document.activeElement;
    if (!active || active === document.body) ref.current?.focus();
  }, [busy]);

  return (
    <button
      ref={ref}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-busy={busy || undefined}
      title={label}
      disabled={disabled || busy}
      onClick={handleToggle}
      className={`relative h-6 w-11 shrink-0 rounded-full border outline-none transition-[background-color,border-color,transform] duration-200 active:scale-95 before:absolute before:-inset-x-0.5 before:-inset-y-3 before:content-[''] focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:opacity-50 ${checked ? 'border-accent bg-accent' : 'border-border bg-surface-2'
        }`}
    >
      <span
        aria-hidden="true"
        className={`absolute left-px top-px h-5 w-5 rounded-full shadow transition-[translate,background-color] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${checked ? 'translate-x-5 bg-accent-fg' : 'translate-x-0 bg-text-primary'
          }`}
      />
    </button>
  );
};