import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import FocusLock from 'react-focus-lock';
import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import { LuX as X } from 'react-icons/lu';
import { useVisualViewport } from '../../hooks/useVisualViewport';
import {
  backdropVariants,
  dialogVariants,
  sheetDragProps,
  shouldDismissSheet,
  SPRING_SHEET,
  EASE_IN,
  useIsMobileViewport,
} from '../../utils/motion';
import { prefersReducedMotion } from '../../utils/reducedMotion';

// Reference-counted so closing a nested dialog doesn't unlock the page behind it.
const openDialogs: symbol[] = [];
let previousBodyOverflow = '';
let previousBodyPaddingRight = '';
let previousHtmlOverflow = '';

/**
 * Trava o scroll da página **inteira** enquanto há modal aberto.
 *
 * Travar só o `body` não basta: em vários navegadores o elemento que rola é
 * o `<html>` (`document.scrollingElement`), e o `overflow:hidden` no `body`
 * deixava a página rolar por baixo do modal. Por isso travamos os dois e
 * compensamos a scrollbar que some — sem isso o layout "puxa" para a esquerda
 * ao abrir/fechar o modal.
 */
function lockPageScroll() {
  if (openDialogs.length > 0) return;
  const root = document.documentElement;
  const body = document.body;
  previousBodyOverflow = body.style.overflow;
  previousBodyPaddingRight = body.style.paddingRight;
  previousHtmlOverflow = root.style.overflow;
  // Largura da scrollbar do viewport (0 em ambientes sem layout, como o jsdom).
  const scrollbarWidth = root.clientWidth > 0 ? window.innerWidth - root.clientWidth : 0;
  body.style.overflow = 'hidden';
  root.style.overflow = 'hidden';
  if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`;
}

/** Destrava a página e devolve os estilos originais de quem travou. */
function unlockPageScroll() {
  document.body.style.overflow = previousBodyOverflow;
  document.body.style.paddingRight = previousBodyPaddingRight;
  document.documentElement.style.overflow = previousHtmlOverflow;
}

export type ModalShellVariant = 'dialog' | 'sheet' | 'fullscreen';

export interface ModalShellProps {
  open: boolean;
  title: React.ReactNode;
  titleId: string;
  role?: 'dialog' | 'alertdialog';
  icon?: React.ReactNode;
  iconClassName?: string;
  borderClassName?: string;
  loading?: boolean;
  closeOnEscape?: boolean;
  onClose: () => void;
  className?: string;
  /**
   * `dialog` (padrão): painel centrado `max-w-md` com padding interno.
   * `sheet`: bottom-sheet `max-w-2xl` (colado na base no mobile), header fixo
   * com `border-b` e corpo rolável (`flex-1 overflow-y-auto`). Sem `body`, o
   * `children` **é** o corpo rolável; com `body`, o `children` fica no header.
   * `fullscreen`: painel em `100dvw × 100dvh`, com header compacto e toolbar
   * horizontal rolável; não usa max-width nem cantos arredondados.
   */
  variant?: ModalShellVariant;
  /**
   * Nome acessível estável do diálogo (`aria-label`); quando presente o
   * `aria-labelledby` não é emitido. Útil enquanto o `title` ainda carrega.
   */
  ariaLabel?: string;
  /** Slot de ações ao lado do botão de fechar (ex.: WhatsApp/Agendar). */
  actions?: React.ReactNode;
  children?: React.ReactNode;
  /**
   * Conteúdo rolável. No `sheet`, quando presente, o `children` continua no
   * header (retrocompatibilidade) e o `body` é quem rola; quando ausente, o
   * `children` é renderizado no corpo rolável.
   */
  body?: React.ReactNode;
  /** Classes extras no container do `body` (complementa `mt-4` ou o scroller do sheet). */
  bodyClassName?: string;
  /** Evita que o primeiro campo abra o teclado automaticamente em telas touch. */
  initialFocus?: 'first-control' | 'close-button';
  /** Executado depois da animação de saída do modal fullscreen. */
  onExitComplete?: () => void;
  footer?: React.ReactNode;
}

interface HeaderProps {
  variant: ModalShellVariant;
  icon?: React.ReactNode;
  iconClassName: string;
  titleId: string;
  title: React.ReactNode;
  actions?: React.ReactNode;
  loading: boolean;
  onClose: () => void;
  closeButtonRef: React.RefObject<HTMLButtonElement | null>;
  children?: React.ReactNode;
}

const ShellHeader: React.FC<HeaderProps> = ({
  variant,
  icon,
  iconClassName,
  titleId,
  title,
  actions,
  loading,
  onClose,
  closeButtonRef,
  children,
}) => {
  const closeButton = (
    <button
      ref={closeButtonRef}
      type="button"
      onClick={onClose}
      disabled={loading}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-text-secondary hover:bg-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-50"
      aria-label="Fechar"
    >
      <X size={variant === 'dialog' ? 16 : 18} />
    </button>
  );

  if (variant === 'fullscreen') {
    return (
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <h3 id={titleId} className="shrink-0 text-sm font-bold text-text-primary">
            {title}
          </h3>
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto overscroll-x-contain">
            {actions}
          </div>
          {closeButton}
        </div>
        {children}
      </div>
    );
  }

  const sheet = variant === 'sheet';
  return (
    <div className="flex items-start gap-3">
      {icon && <div className={`shrink-0 rounded-xl p-2 ${iconClassName}`}>{icon}</div>}
      <div className="flex-1 min-w-0">
        <div className={`flex items-start justify-between ${sheet ? 'gap-3' : 'gap-2'}`}>
          {sheet ? (
            <div id={titleId} className="min-w-0 flex-1">
              {title}
            </div>
          ) : (
            <h3 id={titleId} className="font-bold text-text-primary">
              {title}
            </h3>
          )}
          <div className="flex shrink-0 items-center gap-1">
            {actions}
            {closeButton}
          </div>
        </div>
        {children}
      </div>
    </div>
  );
};

interface FullscreenModalPortalProps {
  open: boolean;
  title: React.ReactNode;
  titleId: string;
  role: 'dialog' | 'alertdialog';
  ariaLabel?: string;
  className: string;
  loading: boolean;
  onClose: () => void;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  body?: React.ReactNode;
  bodyClassName: string;
  footer?: React.ReactNode;
  closeButtonRef: React.RefObject<HTMLButtonElement | null>;
  overlayStyle?: React.CSSProperties;
  onExitComplete?: () => void;
}

function FullscreenModalPortal({
  open,
  title,
  titleId,
  role,
  ariaLabel,
  className,
  loading,
  onClose,
  actions,
  children,
  body,
  bodyClassName,
  footer,
  closeButtonRef,
  overlayStyle,
  onExitComplete,
}: FullscreenModalPortalProps) {
  const reducedMotion = prefersReducedMotion();
  const duration = reducedMotion ? 0 : 0.14;
  const headerProps = {
    variant: 'fullscreen' as const,
    icon: undefined,
    iconClassName: '',
    titleId,
    title,
    actions,
    loading,
    onClose,
    closeButtonRef,
    children,
  };

  return createPortal(
    <AnimatePresence onExitComplete={onExitComplete}>
      {open && (
        <motion.div
          key="fullscreen-modal"
          className="fixed left-0 top-0 z-[110] flex h-[100dvh] w-[100dvw] bg-media-overlay/80 backdrop-blur-md"
          style={overlayStyle}
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
          transition={{ duration }}
        >
          <button
            type="button"
            aria-label="Fechar"
            tabIndex={-1}
            aria-hidden="true"
            disabled={loading}
            onClick={onClose}
            className="absolute inset-0 cursor-default"
          />
          <FocusLock returnFocus className="h-full min-h-0 w-full min-w-0">
            <motion.div
              role={role}
              aria-modal="true"
              aria-label={ariaLabel}
              aria-labelledby={ariaLabel ? undefined : titleId}
              className={`relative flex h-full w-full flex-col overflow-hidden border-0 bg-surface/95 shadow-2xl backdrop-blur-xl pt-[env(safe-area-inset-top,0px)] pr-[env(safe-area-inset-right,0px)] pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] ${className}`}
              initial={reducedMotion ? false : { scale: 0.98 }}
              animate={{ scale: 1 }}
              exit={reducedMotion ? { scale: 1 } : { scale: 0.98 }}
              transition={{ duration }}
            >
              <header className="shrink-0 border-b border-border bg-surface/95 px-4 py-3">
                <ShellHeader {...headerProps} />
              </header>
              {body && (
                <div
                  className={`min-h-0 flex-1 overflow-hidden bg-media-overlay/20 ${bodyClassName}`}
                >
                  {body}
                </div>
              )}
              {footer && (
                <div className="flex shrink-0 gap-2 border-t border-border px-4 py-3">{footer}</div>
              )}
            </motion.div>
          </FocusLock>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

interface StandardModalPortalProps {
  open: boolean;
  titleId: string;
  role: 'dialog' | 'alertdialog';
  ariaLabel?: string;
  borderClassName: string;
  className: string;
  loading: boolean;
  onClose: () => void;
  variant: 'dialog' | 'sheet';
  headerProps: React.ComponentProps<typeof ShellHeader>;
  body?: React.ReactNode;
  bodyClassName: string;
  footer?: React.ReactNode;
  overlayStyle?: React.CSSProperties;
  panelStyle?: React.CSSProperties;
}

function StandardModalPortal({
  open,
  titleId,
  role,
  ariaLabel,
  borderClassName,
  className,
  loading,
  onClose,
  variant,
  headerProps,
  body,
  bodyClassName,
  footer,
  overlayStyle,
  panelStyle,
}: StandardModalPortalProps) {
  const sheet = variant === 'sheet';
  /**
   * Regra do `variant="sheet"` (retrocompatível):
   *
   *  · **sem `body`**: o `children` vira o **corpo rolável** — header fixo em
   *    cima, footer fixo embaixo e o conteúdo rolando no meio. Era o que
   *    faltava: antes o `children` ia parar dentro do `<header>` e o painel
   *    (`overflow-hidden`) cortava o conteúdo, empurrando o footer para fora
   *    da viewport em janelas baixas.
   *  · **com `body`**: o `children` continua no **header** (ex.: as abas do
   *    `ClientProfileSheet`) e quem rola é o `body` — como sempre foi.
   */
  const childrenInBody = sheet && !body;
  const headerChildren = childrenInBody ? undefined : headerProps.children;
  const scrollable = childrenInBody ? headerProps.children : body;

  const isMobile = useIsMobileViewport();
  const dragControls = useDragControls();
  // Só a folha (`sheet`) no mobile pode ser arrastada para fechar; o conteúdo
  // continua rolando normalmente porque o arraste só começa pela alça.
  const draggable = sheet && isMobile && !loading;

  /**
   * Movimento por contexto:
   *  · mobile + `sheet`  → sobe da base por mola e desce ao fechar;
   *  · mobile + `dialog` → cartão flutuante sobe 32px com fade;
   *  · ≥ sm              → fade + leve escala (dialog centrado).
   */
  const panelMotion =
    isMobile && sheet
      ? {
        initial: { y: '100%' },
        animate: { y: 0, transition: SPRING_SHEET },
        exit: { y: '100%', transition: { duration: 0.24, ease: EASE_IN } },
      }
      : isMobile
        ? {
          initial: { opacity: 0, y: 32 },
          animate: { opacity: 1, y: 0, transition: SPRING_SHEET },
          exit: { opacity: 0, y: 20, transition: { duration: 0.18, ease: 'easeIn' as const } },
        }
        : {
          initial: 'hidden',
          animate: 'visible',
          exit: 'exit',
          variants: dialogVariants,
        };

  return createPortal(
    <AnimatePresence>
      {open && (
        <FocusLock key="modal-lock" returnFocus>
          <div
            className={`fixed inset-0 z-[110] flex items-end justify-center ${sheet ? 'sm:p-4' : 'p-4'} sm:items-center`}
            style={overlayStyle}
          >
            {/* Backdrop separado do painel: o fade não deixa a folha translúcida. */}
            <motion.div
              aria-hidden="true"
              className="absolute inset-0 bg-black/70"
              variants={backdropVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
            />
            <button
              type="button"
              aria-label="Fechar"
              tabIndex={-1}
              aria-hidden="true"
              disabled={loading}
              onClick={onClose}
              className="absolute inset-0 cursor-default"
            />
            <motion.div
              role={role}
              aria-modal="true"
              aria-label={ariaLabel}
              aria-labelledby={ariaLabel ? undefined : titleId}
              className={`relative w-full border ${borderClassName} bg-surface shadow-2xl will-change-transform ${sheet
                  ? 'flex max-h-[92dvh] flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl max-w-2xl'
                  : 'max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-2xl p-5 max-w-md'
                } ${className}`}
              style={panelStyle}
              {...panelMotion}
              {...(draggable ? sheetDragProps : {})}
              dragControls={draggable ? dragControls : undefined}
              onDragEnd={
                draggable
                  ? (_event, info) => {
                    if (shouldDismissSheet(info)) onClose();
                  }
                  : undefined
              }
            >
              {sheet && (
                <div
                  data-testid="modal-sheet-grabber"
                  aria-hidden="true"
                  className={`flex h-6 shrink-0 touch-none items-center justify-center sm:hidden ${draggable ? 'cursor-grab active:cursor-grabbing' : ''}`}
                  onPointerDown={event => {
                    if (draggable) dragControls.start(event);
                  }}
                >
                  <span className="h-1 w-9 rounded-full bg-border-strong" />
                </div>
              )}
              {sheet ? (
                <header className="shrink-0 border-b border-border px-4 pb-4 pt-1 sm:px-5 sm:pt-4">
                  <ShellHeader {...headerProps} children={headerChildren} />
                </header>
              ) : (
                <ShellHeader {...headerProps} />
              )}
              {scrollable && (
                <div
                  className={`${sheet ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain ag-scroll px-4 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-5' : 'mt-4'} ${bodyClassName}`}
                  data-modal-body={sheet ? 'sheet' : undefined}
                >
                  {scrollable}
                </div>
              )}
              {footer && (
                <div
                  className={`flex gap-2 ${sheet ? 'shrink-0 border-t border-border px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-5' : 'mt-5'}`}
                  data-modal-footer={sheet ? 'sheet' : undefined}
                >
                  {footer}
                </div>
              )}
            </motion.div>
          </div>
        </FocusLock>
      )}
    </AnimatePresence>,
    document.body
  );
}

export const ModalShell: React.FC<ModalShellProps> = ({
  open,
  title,
  titleId,
  role = 'dialog',
  icon,
  iconClassName = 'bg-accent/15 text-accent',
  borderClassName = 'border-border',
  loading = false,
  closeOnEscape = true,
  onClose,
  className = '',
  variant = 'dialog',
  ariaLabel,
  actions,
  children,
  body,
  bodyClassName = '',
  initialFocus = 'close-button',
  onExitComplete,
  footer,
}) => {
  const fullscreen = variant === 'fullscreen';
  const dialogKey = React.useRef(Symbol('dialog'));
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);
  const fullscreenRef = React.useRef(fullscreen);

  const releaseDialog = React.useCallback(() => {
    const index = openDialogs.indexOf(dialogKey.current);
    if (index < 0) return;
    openDialogs.splice(index, 1);
    if (openDialogs.length === 0) unlockPageScroll();
  }, []);

  useEffect(() => {
    fullscreenRef.current = fullscreen;
  }, [fullscreen]);

  useEffect(() => {
    if (!open) return;
    const key = dialogKey.current;
    lockPageScroll();
    if (!openDialogs.includes(key)) openDialogs.push(key);
    return () => {
      // O fullscreen permanece travado durante a animação de saída; o
      // callback de exit libera a pilha e o scroll do documento.
      if (!fullscreenRef.current) releaseDialog();
    };
  }, [open, releaseDialog]);

  useEffect(() => () => releaseDialog(), [releaseDialog]);

  useEffect(() => {
    if (!fullscreen && !open) releaseDialog();
  }, [fullscreen, open, releaseDialog]);

  const handleExitComplete = React.useCallback(() => {
    releaseDialog();
    onExitComplete?.();
  }, [onExitComplete, releaseDialog]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || openDialogs.at(-1) !== dialogKey.current)
        return;
      e.preventDefault();
      if (closeOnEscape && !loading) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, closeOnEscape, loading, onClose]);

  useEffect(() => {
    // O foco explícito é específico do fullscreen. Nos variants existentes,
    // o FocusLock mantém seu comportamento anterior (primeiro controle).
    if (!open || variant !== 'fullscreen' || initialFocus !== 'close-button') return;
    const rafId = requestAnimationFrame(() => closeButtonRef.current?.focus());
    return () => cancelAnimationFrame(rafId);
  }, [initialFocus, open, variant]);

  const sheet = variant === 'sheet';
  const visualViewport = useVisualViewport(open);
  const headerProps = {
    variant,
    icon,
    iconClassName,
    titleId,
    title,
    actions,
    loading,
    onClose,
    closeButtonRef,
    children,
  };
  const overlayStyle = visualViewport
    ? fullscreen
      ? {
        top: `${visualViewport.top}px`,
        left: `${visualViewport.left}px`,
        width: `${visualViewport.width}px`,
        height: `${visualViewport.height}px`,
      }
      : { top: `${visualViewport.top}px`, height: `${visualViewport.height}px` }
    : undefined;
  const panelStyle = visualViewport
    ? { maxHeight: `${Math.max(160, visualViewport.height - (sheet ? 8 : 32))}px` }
    : undefined;

  if (fullscreen) {
    return (
      <FullscreenModalPortal
        open={open}
        title={title}
        titleId={titleId}
        role={role}
        ariaLabel={ariaLabel}
        className={className}
        loading={loading}
        onClose={onClose}
        actions={actions}
        children={children}
        body={body}
        bodyClassName={bodyClassName}
        footer={footer}
        closeButtonRef={closeButtonRef}
        overlayStyle={overlayStyle}
        onExitComplete={handleExitComplete}
      />
    );
  }

  return (
    <StandardModalPortal
      open={open}
      titleId={titleId}
      role={role}
      ariaLabel={ariaLabel}
      borderClassName={borderClassName}
      className={className}
      loading={loading}
      onClose={onClose}
      variant={variant === 'sheet' ? 'sheet' : 'dialog'}
      headerProps={headerProps}
      body={body}
      bodyClassName={bodyClassName}
      footer={footer}
      overlayStyle={overlayStyle}
      panelStyle={panelStyle}
    />
  );
};