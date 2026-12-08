// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { RefrescoAutomatico } from '@/components/dashboard/RefrescoAutomatico';

const refresh = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh }),
}));

function ponerVisibilidad(estado: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => estado });
}

describe('RefrescoAutomatico', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    refresh.mockClear();
    ponerVisibilidad('visible');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('no pinta nada', () => {
    const { container } = render(<RefrescoAutomatico />);
    expect(container.innerHTML).toBe('');
  });

  it('refresca cada intervalo mientras la pestaña está visible', () => {
    render(<RefrescoAutomatico intervaloMs={1000} />);
    expect(refresh).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(refresh).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2000);
    expect(refresh).toHaveBeenCalledTimes(3);
  });

  it('usa 20 segundos por defecto', () => {
    render(<RefrescoAutomatico />);
    vi.advanceTimersByTime(19_999);
    expect(refresh).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('no refresca si la pestaña está oculta', () => {
    ponerVisibilidad('hidden');
    render(<RefrescoAutomatico intervaloMs={1000} />);
    vi.advanceTimersByTime(5000);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(refresh).not.toHaveBeenCalled();
  });

  it('refresca al volver a la pestaña o a la ventana', () => {
    render(<RefrescoAutomatico intervaloMs={60_000} />);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(refresh).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new Event('focus'));
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('deja de refrescar al desmontarse', () => {
    const { unmount } = render(<RefrescoAutomatico intervaloMs={1000} />);
    unmount();
    vi.advanceTimersByTime(5000);
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
    expect(refresh).not.toHaveBeenCalled();
  });
});
