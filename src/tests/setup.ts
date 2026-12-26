/// <reference types="vitest/globals" />
import * as matchers from '@testing-library/jest-dom/matchers';
import React, { PropsWithChildren } from 'react';
import { cleanup } from '@testing-library/react';

expect.extend(matchers);

/**
 * Feature flag do módulo de Posts (`VITE_POSTS_ENABLED`).
 *
 * O DEFAULT do produto é o módulo DESLIGADO, mas a suíte existente cobre o
 * módulo ligado (comportamento atual). O harness liga a flag para todos os
 * testes; os testes da flag desligada a sobrescrevem em runtime com
 * `vi.stubEnv('VITE_POSTS_ENABLED', 'false')` (a leitura é feita na chamada,
 * não no import — por isso o stub funciona).
 *
 * O stub é refeito a cada teste porque alguns `afterEach` chamam
 * `vi.unstubAllEnvs()`.
 */
beforeEach(() => {
  vi.stubEnv('VITE_POSTS_ENABLED', 'true');
});

const liveIntervals = new Set<ReturnType<typeof setInterval>>();
const nativeSetInterval = globalThis.setInterval.bind(globalThis);
const nativeClearInterval = globalThis.clearInterval.bind(globalThis);
globalThis.setInterval = ((handler: TimerHandler, timeout?: number, ...args: unknown[]) => {
  const id = nativeSetInterval(handler, timeout, ...args);
  liveIntervals.add(id);
  return id;
}) as typeof setInterval;
globalThis.clearInterval = ((id?: ReturnType<typeof setInterval>) => {
  if (id !== undefined) liveIntervals.delete(id);
  nativeClearInterval(id);
}) as typeof clearInterval;

afterEach(() => {
  cleanup();
  for (const id of liveIntervals) nativeClearInterval(id);
  liveIntervals.clear();
});

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

class ResizeObserverMock {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
vi.stubGlobal('ResizeObserver', ResizeObserverMock);

class IntersectionObserverMock {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  takeRecords() {
    return [];
  }
}
vi.stubGlobal('IntersectionObserver', IntersectionObserverMock);

vi.mock('@floating-ui/react', async importOriginal => {
  const actual = await importOriginal<typeof import('@floating-ui/react')>();
  return {
    ...actual,
    autoUpdate: () => () => undefined,
  };
});

vi.mock('react-focus-lock', () => {
  const PassThrough = ({ children }: { children: React.ReactNode }) => children;
  return { default: PassThrough, FocusLock: PassThrough };
});

vi.mock('framer-motion', () => {
  // Props do framer-motion que não existem no DOM (ficam de fora do elemento mockado).
  const MOTION_ONLY_PROPS = new Set([
    'animate',
    'initial',
    'exit',
    'transition',
    'variants',
    'whileHover',
    'whileTap',
    'whileInView',
    'layout',
    'layoutId',
    'drag',
    'dragControls',
    'dragListener',
    'dragConstraints',
    'dragElastic',
    'dragMomentum',
    'dragSnapToOrigin',
    'onDragEnd',
  ]);
  const stripMotionProps = (props: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(props).filter(([key]) => !MOTION_ONLY_PROPS.has(key)));
  // Um componente por tag (cache): `motion.div` precisa ter identidade estável entre
  // renders, como no framer-motion real — senão a subárvore remonta a cada render.
  const motionComponents = new Map<string, React.ComponentType<Record<string, unknown>>>();
  const motion = new Proxy(
    {},
    {
      get: (_target, tag: string) => {
        const cached = motionComponents.get(tag);
        if (cached) return cached;
        const MotionComponent = React.forwardRef(
          (props: Record<string, unknown> & { children?: React.ReactNode }, ref) =>
            React.createElement(tag, { ...stripMotionProps(props), ref }, props.children)
        );
        MotionComponent.displayName = `motion.${tag}`;
        motionComponents.set(tag, MotionComponent as never);
        return MotionComponent;
      },
    }
  );
  return {
    motion,
    AnimatePresence: ({ children }: { children?: React.ReactNode }) => children ?? null,
    MotionConfig: ({ children }: { children?: React.ReactNode }) => children ?? null,
    useAnimation: () => ({ start: vi.fn(), stop: vi.fn(), set: vi.fn() }),
    useDragControls: () => ({ start: vi.fn() }),
    useReducedMotion: () => true,
  };
});

/** ThemeProvider real chama useAuth — stub global para smoke RTL. */
vi.mock('../contexts/ThemeContext', () => {
  const themeValue = {
    theme: 'dark' as const,
    resolvedTheme: 'dark' as const,
    toggleTheme: () => undefined,
    setTheme: () => undefined,
  };
  return {
    ThemeProvider: ({ children }: PropsWithChildren) =>
      React.createElement(React.Fragment, null, children),
    useTheme: () => themeValue,
    useThemeOptional: () => themeValue,
    useOptionalTheme: () => 'dark' as const,
  };
});
// Os cronômetros de reenvio ficam no sessionStorage; um teste não pode bloquear o outro.
afterEach(() => window.sessionStorage.clear());
