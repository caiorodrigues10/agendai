import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RescheduleDone, { isMobileDevice, whatsappUrl } from './RescheduleDone';

const agent = (value: string) => vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(value);

describe('remarcação concluída', () => {
  const assign = vi.fn();
  const original = window.location;
  beforeEach(() => {
    vi.useFakeTimers();
    Object.defineProperty(window, 'location', { configurable: true, value: { ...original, assign } });
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    assign.mockClear();
    Object.defineProperty(window, 'location', { configurable: true, value: original });
  });

  it('no celular volta para o WhatsApp', () => {
    agent('Mozilla/5.0 (Linux; Android 13) Mobile');
    render(<RescheduleDone date="2026-12-23T00:00:00.000Z" time="11:30" whatsappPhone="5511999999999" />);
    expect(screen.getByText('23/12/2026 às 11:30')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(3000));
    expect(assign).toHaveBeenCalledWith('whatsapp://send?phone=5511999999999');
  });

  it('no computador fica só na animação', () => {
    agent('Mozilla/5.0 (Windows NT 10.0; Win64; x64)');
    render(<RescheduleDone date="2026-12-23" time="11:30" />);
    act(() => vi.advanceTimersByTime(10_000));
    expect(assign).not.toHaveBeenCalled();
    expect(screen.queryByText(/WhatsApp/)).not.toBeInTheDocument();
    expect(isMobileDevice()).toBe(false);
    expect(whatsappUrl(null)).toBe('whatsapp://');
  });
});
