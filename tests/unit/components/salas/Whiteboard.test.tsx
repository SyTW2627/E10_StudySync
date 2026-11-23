import { render, screen, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';

const mockSend      = vi.fn();
const mockOn        = vi.fn().mockReturnThis();
const mockSubscribe = vi.fn((cb: (s: string) => void) => { cb('SUBSCRIBED'); return mockCanal; });
const mockCanal     = { send: mockSend, on: mockOn, subscribe: mockSubscribe };
const mockRemoveChannel = vi.fn();

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({ channel: vi.fn(() => mockCanal), removeChannel: mockRemoveChannel }),
}));

const mockListen        = vi.fn(() => vi.fn());   
const mockGetCamera     = vi.fn(() => ({ x: 0, y: 0, z: 1 }));
const mockGetSnapshot   = vi.fn(() => ({ document: {}, session: {} }));
const mockLoadSnapshot  = vi.fn();
const mockMerge         = vi.fn((cb: () => void) => cb());
const mockPut           = vi.fn();
const mockRemove        = vi.fn();

const mockEditor = {
  store: { listen: mockListen, mergeRemoteChanges: mockMerge, put: mockPut, remove: mockRemove },
  getCamera:    mockGetCamera,
  getSnapshot:  mockGetSnapshot,
  loadSnapshot: mockLoadSnapshot,
};

const mockChannelFn = vi.fn(() => mockCanal);

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({ channel: mockChannelFn, removeChannel: mockRemoveChannel }),
}));

let capturedOnMount: ((e: typeof mockEditor) => void) | null = null;

vi.mock('tldraw', () => ({
  Tldraw: ({ onMount }: { onMount?: (e: any) => void }) => {
    capturedOnMount = onMount ?? null;
    return <div data-testid="tldraw-canvas" />;
  },
  createTLStore:    vi.fn(() => ({})),
  defaultShapeUtils: [],
}));

vi.mock('tldraw/tldraw.css', () => ({}));

import Whiteboard, { colorDeUsuario } from '@/components/salas/Whiteboard';

const COLORES = ['#f97316', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#06b6d4'];

function renderPizarra(props: Partial<React.ComponentProps<typeof Whiteboard>> = {}) {
  return render(
    <Whiteboard salaId="sala-1" userId="user-abc" nombreUsuario="Paulo" {...props} />
  );
}

function montarEditor() {
  return capturedOnMount?.(mockEditor) as (() => void) | undefined;
}

function getBroadcastHandler(event: string) {
  const call = mockOn.mock.calls.find(
    (c) => (c[1] as { event?: string })?.event === event
  );
  return call?.[2] as ((arg: { payload: any }) => void) | undefined;
}

function getListenCallback(scope: 'document' | 'session') {
  const call = mockListen.mock.calls.find(
    (c) => (c.at(1) as unknown as { scope?: string })?.scope === scope
  );
  return call?.at(0) as ((changes: any) => void) | undefined;
}

beforeEach(() => {
  vi.clearAllMocks();
  capturedOnMount = null;
});

describe('colorDeUsuario', () => {
  it('siempre devuelve el mismo color para el mismo id', () => {
    expect(colorDeUsuario('user-1')).toBe(colorDeUsuario('user-1'));
  });

  it('devuelve uno de los 6 colores válidos', () => {
    ['a', 'bb', 'ccc', 'dddd', 'eeeee', 'ffffff'].forEach((id) =>
      expect(COLORES).toContain(colorDeUsuario(id))
    );
  });

  it('ids diferentes producen variación de color (no siempre el mismo)', () => {
    const set = new Set(
      ['u0', 'u1', 'u2', 'u3', 'u4', 'u5', 'u6'].map(colorDeUsuario)
    );
    expect(set.size).toBeGreaterThan(1);
  });

  it('es estable ante cadenas vacías y cadenas largas', () => {
    expect(COLORES).toContain(colorDeUsuario(''));
    expect(COLORES).toContain(colorDeUsuario('a'.repeat(100)));
  });
});

describe('Whiteboard — renderizado', () => {
  it('renderiza el canvas de tldraw', () => {
    renderPizarra();
    expect(screen.getByTestId('tldraw-canvas')).toBeInTheDocument();
  });

  it('renderiza la capa de cursores con pointer-events-none', () => {
    const { container } = renderPizarra();
    expect(container.querySelector('.pointer-events-none.absolute.inset-0')).toBeInTheDocument();
  });

  it('no muestra cursores remotos cuando ninguno se ha recibido', () => {
    const { container } = renderPizarra();
    montarEditor();
    expect(container.querySelectorAll('svg')).toHaveLength(0);
  });
});

describe('Whiteboard — onMount / canal Supabase', () => {
  it('crea el canal con el id de sala correcto', () => {
    renderPizarra({ salaId: 'sala-99' });
    montarEditor();
    expect(mockChannelFn).toHaveBeenCalledWith('pizarra-sala-99', expect.any(Object));
  });

  it('al suscribirse pide snapshot con su userId', () => {
    renderPizarra({ userId: 'yo-123' });
    montarEditor();
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'solicitar_snapshot',
        payload: { userId: 'yo-123' },
      })
    );
  });

  it('registra handlers para los 5 eventos broadcast', () => {
    renderPizarra();
    montarEditor();
    const eventos = mockOn.mock.calls.map((c) => (c[1] as { event: string }).event);
    expect(eventos).toContain('cambio');
    expect(eventos).toContain('cursor');
    expect(eventos).toContain('salida');
    expect(eventos).toContain('solicitar_snapshot');
    expect(eventos).toContain('snapshot');
  });

  it('store.listen se llama para scope document y scope session', () => {
    renderPizarra();
    montarEditor();
    const scopes = mockListen.mock.calls.map((c) => (c.at(1) as unknown as { scope: string })?.scope);
    expect(scopes).toContain('document');
    expect(scopes).toContain('session');
  });

  it('callback de scope session no lanza (cubre forzarRender)', () => {
    renderPizarra({ userId: 'yo' });
    montarEditor();
    const cb = getListenCallback('session');
    expect(() => cb?.({})).not.toThrow(); 
  });
});

describe('Whiteboard — eventos de puntero', () => {
  it('onPointerLeave envía evento "salida" con el userId', () => {
    const { container } = renderPizarra({ userId: 'user-abc' });
    montarEditor();
    fireEvent.pointerLeave(container.firstChild as HTMLElement);
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'salida',
        payload: { userId: 'user-abc' },
      })
    );
  });

  it('onPointerMove calcula coordenadas de página correctamente', () => {
    mockGetCamera.mockReturnValue({ x: 10, y: 5, z: 2 });
    const { container } = renderPizarra({ userId: 'user-abc', nombreUsuario: 'Paulo' });
    montarEditor();

    const wrapper = container.firstChild as HTMLElement;
    vi.spyOn(wrapper, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, right: 800, bottom: 600,
      width: 800, height: 600, x: 0, y: 0, toJSON: () => {},
    });

    fireEvent.pointerMove(wrapper, { clientX: 100, clientY: 50 });

    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'cursor',
        payload: expect.objectContaining({
          userId: 'user-abc',
          nombre: 'Paulo',
          x: 40,
          y: 20,
        }),
      })
    );
  });

  it('onPointerMove incluye el color asignado al userId', () => {
    mockGetCamera.mockReturnValue({ x: 0, y: 0, z: 1 });
    const { container } = renderPizarra({ userId: 'user-abc' });
    montarEditor();
    const wrapper = container.firstChild as HTMLElement;
    vi.spyOn(wrapper, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, right: 800, bottom: 600,
      width: 800, height: 600, x: 0, y: 0, toJSON: () => {},
    });
    fireEvent.pointerMove(wrapper, { clientX: 0, clientY: 0 });
    const payload = mockSend.mock.calls.find(
      (c) => c[0].event === 'cursor'
    )?.[0].payload;
    expect(COLORES).toContain(payload?.color);
    expect(payload?.color).toBe(colorDeUsuario('user-abc'));
  });
});

describe('Whiteboard — handlers broadcast', () => {
  it('"cambio" de otro usuario aplica mergeRemoteChanges con put', () => {
    renderPizarra({ userId: 'yo' });
    montarEditor();
    getBroadcastHandler('cambio')?.({
      payload: { userId: 'otro', added: [{ id: 'r1' }], updated: [], removed: [] },
    });
    expect(mockMerge).toHaveBeenCalled();
    expect(mockPut).toHaveBeenCalledWith([{ id: 'r1' }]);
  });

  it('"cambio" del propio userId se ignora', () => {
    renderPizarra({ userId: 'yo' });
    montarEditor();
    getBroadcastHandler('cambio')?.({
      payload: { userId: 'yo', added: [{ id: 'r1' }], updated: [], removed: [] },
    });
    expect(mockMerge).not.toHaveBeenCalled();
  });

  it('"cambio" con updated llama put con los registros actualizados', () => {
    renderPizarra({ userId: 'yo' });
    montarEditor();
    getBroadcastHandler('cambio')?.({
      payload: { userId: 'otro', added: [], updated: [{ id: 'u1' }], removed: [] },
    });
    expect(mockPut).toHaveBeenCalledWith([{ id: 'u1' }]);
  });

  it('"cambio" con removed llama store.remove', () => {
    renderPizarra({ userId: 'yo' });
    montarEditor();
    getBroadcastHandler('cambio')?.({
      payload: { userId: 'otro', added: [], updated: [], removed: ['r-id'] },
    });
    expect(mockRemove).toHaveBeenCalledWith(['r-id']);
  });

  it('"salida" elimina el cursor del participante que se fue', async () => {
    const { findByText } = renderPizarra({ userId: 'yo' });
    montarEditor();
    // Primero añadimos el cursor
    getBroadcastHandler('cursor')?.({
      payload: { userId: 'otro', nombre: 'Ana', x: 0, y: 0, color: '#f97316' },
    });
    // Luego lo eliminamos
    getBroadcastHandler('salida')?.({ payload: { userId: 'otro' } });
    expect(document.querySelector('[data-testid="cursor-otro"]')).toBeNull();
  });

  it('"solicitar_snapshot" envía el snapshot al usuario que lo pidió', () => {
    renderPizarra({ userId: 'yo' });
    montarEditor();
    mockSend.mockClear();
    getBroadcastHandler('solicitar_snapshot')?.({
      payload: { userId: 'recien-llegado' },
    });
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'snapshot',
        payload: expect.objectContaining({
          paraUsuario: 'recien-llegado',
          snapshot: expect.any(Object),
        }),
      })
    );
  });

  it('"solicitar_snapshot" propio se ignora', () => {
    renderPizarra({ userId: 'yo' });
    montarEditor();
    mockSend.mockClear();
    getBroadcastHandler('solicitar_snapshot')?.({
      payload: { userId: 'yo' },
    });
    expect(mockSend).not.toHaveBeenCalledWith(
      expect.objectContaining({ event: 'snapshot' })
    );
  });

  it('"snapshot" para este usuario llama loadSnapshot', () => {
    renderPizarra({ userId: 'yo' });
    montarEditor();
    const snap = { document: { foo: 1 }, session: {} };
    getBroadcastHandler('snapshot')?.({
      payload: { paraUsuario: 'yo', snapshot: snap },
    });
    expect(mockLoadSnapshot).toHaveBeenCalledWith(snap);
  });

  it('"snapshot" para otro usuario no llama loadSnapshot', () => {
    renderPizarra({ userId: 'yo' });
    montarEditor();
    getBroadcastHandler('snapshot')?.({
      payload: { paraUsuario: 'otro', snapshot: {} },
    });
    expect(mockLoadSnapshot).not.toHaveBeenCalled();
  });

  it('"cursor" renderiza el puntero del usuario remoto', async () => {
    renderPizarra({ userId: 'yo' });
    montarEditor();
    await act(async () => {
      getBroadcastHandler('cursor')?.({
        payload: { userId: 'otro', nombre: 'Ana', x: 100, y: 50, color: '#f97316' },
      });
    });
    expect(screen.getByText('Ana')).toBeInTheDocument();
  });

  it('"salida" procesa el updater y elimina el cursor del DOM', async () => {
    renderPizarra({ userId: 'yo' });
    montarEditor();
    await act(async () => {
      getBroadcastHandler('cursor')?.({
        payload: { userId: 'otro', nombre: 'Ana', x: 0, y: 0, color: '#f97316' },
      });
    });
    await act(async () => {
      getBroadcastHandler('salida')?.({ payload: { userId: 'otro' } });
    });
    expect(screen.queryByText('Ana')).not.toBeInTheDocument();
  });
});

describe('Whiteboard — listen (document)', () => {
  it('emite "cambio" cuando el store cambia con source user', () => {
    renderPizarra({ userId: 'yo' });
    montarEditor();
    const cb = getListenCallback('document');
    cb?.({
      source: 'user',
      changes: {
        added: { a: { id: 'a' } },
        updated: {},
        removed: {},
      },
    });
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'cambio' })
    );
  });

  it('no emite nada si source no es user', () => {
    renderPizarra({ userId: 'yo' });
    montarEditor();
    mockSend.mockClear();
    const cb = getListenCallback('document');
    cb?.({
      source: 'remote',
      changes: { added: { a: { id: 'a' } }, updated: {}, removed: {} },
    });
    expect(mockSend).not.toHaveBeenCalledWith(
      expect.objectContaining({ event: 'cambio' })
    );
  });

  it('no emite nada si los cambios están vacíos', () => {
    renderPizarra({ userId: 'yo' });
    montarEditor();
    mockSend.mockClear();
    const cb = getListenCallback('document');
    cb?.({ source: 'user', changes: { added: {}, updated: {}, removed: {} } });
    expect(mockSend).not.toHaveBeenCalledWith(
      expect.objectContaining({ event: 'cambio' })
    );
  });
});

describe('Whiteboard — cleanup', () => {
  it('al desmontar envía "salida" y elimina el canal', () => {
    renderPizarra({ userId: 'yo' });
    const cleanup = montarEditor();
    mockSend.mockClear();
    cleanup?.();
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'salida', payload: { userId: 'yo' } })
    );
    expect(mockRemoveChannel).toHaveBeenCalled();
  });
});