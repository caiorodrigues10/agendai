/// <reference types="vitest/globals" />
import { act, renderHook } from '@testing-library/react';
import { moveId, useDragReorder } from './useDragReorder';

describe('moveId', () => {
  it('move para cima, para baixo e respeita os limites', () => {
    expect(moveId(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b']);
    expect(moveId(['a', 'b', 'c'], 'a', 2)).toEqual(['b', 'c', 'a']);
    expect(moveId(['a', 'b', 'c'], 'b', 99)).toEqual(['a', 'c', 'b']);
    expect(moveId(['a', 'b', 'c'], 'b', -5)).toEqual(['b', 'a', 'c']);
  });
});

describe('useDragReorder — teclado', () => {
  const key = (k: string) =>
    ({ key: k, preventDefault: vi.fn() }) as unknown as React.KeyboardEvent;

  it('seta para baixo move o item e chama onCommit com a nova ordem', async () => {
    const onCommit = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() => useDragReorder({ ids: ['a', 'b', 'c'], onCommit }));

    await act(async () => {
      result.current.getHandleProps('a', 'Ana').onKeyDown(key('ArrowDown'));
    });
    expect(onCommit).toHaveBeenCalledWith(['b', 'a', 'c']);
  });

  it('não faz nada no primeiro item com seta para cima', async () => {
    const onCommit = vi.fn();
    const { result } = renderHook(() => useDragReorder({ ids: ['a', 'b'], onCommit }));

    await act(async () => {
      result.current.getHandleProps('a', 'Ana').onKeyDown(key('ArrowUp'));
    });
    expect(onCommit).not.toHaveBeenCalled();
  });
});
