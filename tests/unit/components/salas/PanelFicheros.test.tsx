// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within, createEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FicheroSala } from '@/lib/ficheros/ficheros-service';

const listarFicherosSala = vi.fn();
const subirFicheroSala = vi.fn();
const obtenerUrlDescargaFichero = vi.fn();
const eliminarFicheroSala = vi.fn();

vi.mock('@/lib/ficheros/ficheros-service', () => ({
  listarFicherosSala: (...a: unknown[]) => listarFicherosSala(...a),
  subirFicheroSala: (...a: unknown[]) => subirFicheroSala(...a),
  obtenerUrlDescargaFichero: (...a: unknown[]) => obtenerUrlDescargaFichero(...a),
  eliminarFicheroSala: (...a: unknown[]) => eliminarFicheroSala(...a),
}));

let onRealtimeEvent: (() => void) | null = null;
let onSubscribeStatus: ((status: string) => void) | null = null;

const getSession = vi.fn();
const setAuth = vi.fn();
const subscribe = vi.fn();
const removeChannel = vi.fn();

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: { getSession },
    realtime: { setAuth },
    channel: vi.fn(() => {
      const ch = {
        on: vi.fn((_ev: string, _cfg: unknown, cb: () => void) => {
          onRealtimeEvent = cb;
          return ch;
        }),
        subscribe: subscribe.mockImplementation((cb?: (status: string) => void) => {
          onSubscribeStatus = cb ?? null;
          return ch;
        }),
      };
      return ch;
    }),
    removeChannel,
  }),
}));

import PanelFicheros from '@/components/salas/PanelFicheros';

const SALA_ID = '11111111-1111-1111-1111-111111111111';

const ficheroPdf: FicheroSala = {
  id: 'f-1',
  sala_id: SALA_ID,
  subido_por: 'u-1',
  url: `${SALA_ID}/1-tema1.pdf`,
  nombre: 'Tema1.pdf',
  tipo_mime: 'application/pdf',
  tamano: 1024 * 1024, // 1 MB
  created_at: '2026-11-24T10:00:00Z',
  autor_nombre: 'ana',
};

const ficheroPng: FicheroSala = {
  id: 'f-2',
  sala_id: SALA_ID,
  subido_por: 'u-2',
  url: `${SALA_ID}/2-esquema.png`,
  nombre: 'Esquema.png',
  tipo_mime: 'image/png',
  tamano: 512 * 1024, // 512 KB
  created_at: '2026-11-24T10:05:00Z',
  autor_nombre: 'carlos',
};

const ficheroDocx: FicheroSala = {
  id: 'f-3',
  sala_id: SALA_ID,
  subido_por: 'u-2',
  url: `${SALA_ID}/3-resumen.docx`,
  nombre: 'Resumen.docx',
  tipo_mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  tamano: 2048,
  created_at: '2026-11-24T10:10:00Z',
  autor_nombre: 'carlos',
};

const ficheroPptx: FicheroSala = {
  id: 'f-4',
  sala_id: SALA_ID,
  subido_por: 'u-1',
  url: `${SALA_ID}/4-diapos.pptx`,
  nombre: 'Diapos.pptx',
  tipo_mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  tamano: 4096,
  created_at: '2026-11-24T10:15:00Z',
  autor_nombre: 'ana',
};

beforeEach(() => {
  vi.clearAllMocks();
  onRealtimeEvent = null;
  onSubscribeStatus = null;
  getSession.mockResolvedValue({ data: { session: { access_token: 'jwt-test' } } });
  listarFicherosSala.mockResolvedValue({});
});

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

describe('PanelFicheros: renderizado y permisos', () => {
  it('muestra el contador a cero sin botón "Ver todo" cuando no hay ficheros', () => {
    const onFicherosChange = vi.fn();
    render(
      <PanelFicheros
        salaId={SALA_ID}
        usuarioActualId="u-1"
        esAdmin={false}
        onFicherosChange={onFicherosChange}
      />
    );

    expect(screen.getByText('Archivos de la sesión')).toBeTruthy();
    expect(screen.getByText('0 archivos · 0 B')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ver todo' })).toBeNull();
    expect(screen.getByRole('button', { name: /Subir archivo/ })).toBeTruthy();
    expect(onFicherosChange).toHaveBeenCalledWith([]);
  });

  it('muestra singular con 1 archivo y renderiza todos los tipos visuales (incluidos desconocidos)', () => {
    const ficheroOtro: FicheroSala = {
      ...ficheroPdf,
      id: 'f-5',
      nombre: 'notas.txt',
      tipo_mime: 'text/plain',
      tamano: 0,
    };
    const ficheroSinExt: FicheroSala = {
      ...ficheroPdf,
      id: 'f-6',
      nombre: 'LEEME',
      tipo_mime: 'application/octet-stream',
      tamano: 100,
    };

    const { unmount } = render(
      <PanelFicheros
        salaId={SALA_ID}
        usuarioActualId="u-1"
        esAdmin={false}
        ficherosIniciales={[ficheroPdf]}
      />
    );
    expect(screen.getByText('1 archivo · 1 MB')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ver todo' })).toBeTruthy();
    unmount();

    render(
      <PanelFicheros
        salaId={SALA_ID}
        usuarioActualId="u-1"
        esAdmin={true}
        ficherosIniciales={[
          ficheroPdf,
          ficheroPng,
          ficheroDocx,
          ficheroPptx,
          ficheroOtro,
          ficheroSinExt,
        ]}
      />
    );

    expect(screen.getByText('PDF · 1 MB')).toBeTruthy();
    expect(screen.getByText('PNG · 512 KB')).toBeTruthy();
    expect(screen.getByText('DOCX · 2 KB')).toBeTruthy();
    expect(screen.getByText('PPTX · 4 KB')).toBeTruthy();
    expect(screen.getByText('TXT · 0 B')).toBeTruthy();
    expect(screen.getByText('ARCHIVO · 100 B')).toBeTruthy();
  });

  it('solo muestra el botón de eliminar al autor del archivo o al administrador', () => {
    const { unmount } = render(
      <PanelFicheros
        salaId={SALA_ID}
        usuarioActualId="u-1"
        esAdmin={false}
        ficherosIniciales={[ficheroPdf, ficheroPng]}
      />
    );

    expect(screen.getByRole('button', { name: 'Eliminar Tema1.pdf' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Eliminar Esquema.png' })).toBeNull();
    unmount();

    render(
      <PanelFicheros
        salaId={SALA_ID}
        usuarioActualId="u-99"
        esAdmin={true}
        ficherosIniciales={[ficheroPdf, ficheroPng]}
      />
    );

    expect(screen.getByRole('button', { name: 'Eliminar Tema1.pdf' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Eliminar Esquema.png' })).toBeTruthy();
  });
});

describe('PanelFicheros: subida y arrastrar/soltar', () => {
  it('sube un archivo desde el selector, actualiza la lista sin duplicar y notifica onFicherosChange', async () => {
    const u = userEvent.setup();
    const onFicherosChange = vi.fn();
    const nuevo: FicheroSala = {
      ...ficheroPng,
      id: 'f-nuevo',
      subido_por: 'u-1',
      nombre: 'Nuevo.png',
    };
    subirFicheroSala
      .mockResolvedValueOnce({ data: nuevo })
      .mockResolvedValueOnce({ data: nuevo }); // repetido: no debe duplicarse

    render(
      <PanelFicheros
        salaId={SALA_ID}
        usuarioActualId="u-1"
        esAdmin={false}
        ficherosIniciales={[ficheroPdf]}
        onFicherosChange={onFicherosChange}
      />
    );

    const input = screen.getByLabelText('Seleccionar archivo para subir') as HTMLInputElement;
    const clickSpy = vi.spyOn(input, 'click');

    await u.click(screen.getByRole('button', { name: /Subir archivo/ }));
    expect(clickSpy).toHaveBeenCalledTimes(1);

    const archivo = new File(['png'], 'Nuevo.png', { type: 'image/png' });
    await u.upload(input, archivo);

    await waitFor(() =>
      expect(subirFicheroSala).toHaveBeenCalledWith(expect.anything(), {
        salaId: SALA_ID,
        usuarioId: 'u-1',
        file: archivo,
      })
    );
    expect(await screen.findByText('Nuevo.png')).toBeTruthy();
    expect(onFicherosChange).toHaveBeenLastCalledWith([nuevo, ficheroPdf]);

    // Si vuelve a llegar el mismo id, no se añade duplicado
    await u.upload(input, archivo);
    await waitFor(() => expect(subirFicheroSala).toHaveBeenCalledTimes(2));
    expect(screen.getAllByText('Nuevo.png')).toHaveLength(1);
  });

  it('muestra error de subida y permite cerrar el aviso', async () => {
    const u = userEvent.setup({ applyAccept: false });
    subirFicheroSala.mockResolvedValueOnce({
      error: 'Formato no permitido. Solo se aceptan archivos PDF, PNG, DOCX, PPTX.',
    });

    render(
      <PanelFicheros
        salaId={SALA_ID}
        usuarioActualId="u-1"
        esAdmin={false}
      />
    );

    const input = screen.getByLabelText('Seleccionar archivo para subir');
    fireEvent.change(input, { target: { files: [] } }); // sin archivo: no llama al servicio
    expect(subirFicheroSala).not.toHaveBeenCalled();

    const invalido = new File(['x'], 'foto.jpg', { type: 'image/jpeg' });
    await u.upload(input, invalido);

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText(/Formato no permitido/)).toBeTruthy();

    await u.click(screen.getByRole('button', { name: 'Cerrar aviso' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('permite arrastrar y soltar archivos e ignora nuevos envíos mientras sube', async () => {
    let resolverSubida: (v: unknown) => void = () => {};
    subirFicheroSala.mockReturnValueOnce(new Promise((r) => { resolverSubida = r; }));

    render(
      <PanelFicheros
        salaId={SALA_ID}
        usuarioActualId="u-1"
        esAdmin={false}
      />
    );

    const seccion = screen.getByRole('region', { name: 'Archivos de la sesión' });
    const botonSubir = screen.getByRole('button', { name: /Subir archivo/ });

    fireEvent.dragOver(seccion);
    expect(botonSubir.className).toContain('border-purple-500');

    // Salir hacia un hijo interno mantiene el estado de arrastre
    const dragLeaveInterno = createEvent.dragLeave(seccion);
    Object.defineProperty(dragLeaveInterno, 'relatedTarget', { value: botonSubir });
    fireEvent(seccion, dragLeaveInterno);
    expect(botonSubir.className).toContain('border-purple-500');

    // Salir fuera de la sección desactiva el estado de arrastre
    const dragLeaveExterno = createEvent.dragLeave(seccion);
    Object.defineProperty(dragLeaveExterno, 'relatedTarget', { value: document.body });
    fireEvent(seccion, dragLeaveExterno);
    expect(botonSubir.className).not.toContain('border-purple-500');

    const archivo = new File(['pdf'], 'Arrastrado.pdf', { type: 'application/pdf' });
    fireEvent.drop(seccion, { dataTransfer: { files: [archivo] } });

    expect(await screen.findByText('Subiendo...')).toBeTruthy();
    // Un segundo drop mientras está subiendo se ignora
    fireEvent.drop(seccion, { dataTransfer: { files: [archivo] } });
    expect(subirFicheroSala).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolverSubida({ data: { ...ficheroPdf, id: 'f-drop', nombre: 'Arrastrado.pdf' } });
    });

    expect(await screen.findByText('Arrastrado.pdf')).toBeTruthy();
  });
});

describe('PanelFicheros: descarga individual, borrado y modal "Ver todo"', () => {
  it('descarga individualmente al hacer clic en una tarjeta y evita clics simultáneos', async () => {
    const clickAnchor = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    let resolverUrl: (v: unknown) => void = () => {};
    obtenerUrlDescargaFichero.mockReturnValueOnce(
      new Promise((r) => { resolverUrl = r; })
    );

    const u = userEvent.setup();
    render(
      <PanelFicheros
        salaId={SALA_ID}
        usuarioActualId="u-1"
        esAdmin={false}
        ficherosIniciales={[ficheroPdf, ficheroPng]}
      />
    );

    const tarjetaPdf = screen.getByTitle('Descargar Tema1.pdf (subido por @ana)');
    const tarjetaPng = screen.getByTitle('Descargar Esquema.png (subido por @carlos)');

    await u.click(tarjetaPdf);
    await u.click(tarjetaPng); // bloqueada mientras descarga el primero
    expect(obtenerUrlDescargaFichero).toHaveBeenCalledTimes(1);
    expect(obtenerUrlDescargaFichero).toHaveBeenCalledWith(
      expect.anything(),
      ficheroPdf.url,
      ficheroPdf.nombre
    );

    await act(async () => {
      resolverUrl({ url: 'https://storage.test/signed/Tema1.pdf' });
    });

    expect(clickAnchor).toHaveBeenCalledTimes(1);
  });

  it('muestra error si falla la descarga (con mensaje o sin URL)', async () => {
    const u = userEvent.setup();
    obtenerUrlDescargaFichero
      .mockResolvedValueOnce({ error: 'Enlace expirado' })
      .mockResolvedValueOnce({});

    render(
      <PanelFicheros
        salaId={SALA_ID}
        usuarioActualId="u-1"
        esAdmin={false}
        ficherosIniciales={[ficheroPdf]}
      />
    );

    const tarjeta = screen.getByTitle('Descargar Tema1.pdf (subido por @ana)');
    await u.click(tarjeta);
    expect(await screen.findByText('Enlace expirado')).toBeTruthy();

    await u.click(tarjeta);
    expect(await screen.findByText('No se pudo descargar el archivo.')).toBeTruthy();
  });

  it('elimina un archivo correctamente, muestra error si falla y evita borrados concurrentes', async () => {
    const u = userEvent.setup();
    const onFicherosChange = vi.fn();
    eliminarFicheroSala.mockResolvedValueOnce({ error: 'Sin permiso' });

    render(
      <PanelFicheros
        salaId={SALA_ID}
        usuarioActualId="u-1"
        esAdmin={true}
        ficherosIniciales={[ficheroPdf, ficheroPng]}
        onFicherosChange={onFicherosChange}
      />
    );

    await u.click(screen.getByRole('button', { name: 'Eliminar Tema1.pdf' }));
    expect(await screen.findByText('No se pudo eliminar: Sin permiso')).toBeTruthy();
    expect(screen.getByText('Tema1.pdf')).toBeTruthy();

    let resolverBorrado: (v: unknown) => void = () => {};
    eliminarFicheroSala.mockReturnValueOnce(new Promise((r) => { resolverBorrado = r; }));

    const btnBorrarPdf = screen.getByRole('button', { name: 'Eliminar Tema1.pdf' });
    const btnBorrarPng = screen.getByRole('button', { name: 'Eliminar Esquema.png' });

    fireEvent.click(btnBorrarPdf);
    fireEvent.click(btnBorrarPng); // ignorado mientras hay un borrado en curso
    expect(eliminarFicheroSala).toHaveBeenCalledTimes(2);

    await act(async () => {
      resolverBorrado({ ok: true });
    });

    await waitFor(() => expect(screen.queryByText('Tema1.pdf')).toBeNull());
    expect(onFicherosChange).toHaveBeenLastCalledWith([ficheroPng]);
  });

  it('permite abrir "Ver todo", descargar, eliminar desde el modal y cerrarlo', async () => {
    const u = userEvent.setup();
    const clickAnchor = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    obtenerUrlDescargaFichero.mockResolvedValueOnce({
      url: 'https://storage.test/signed/Tema1.pdf',
    });
    eliminarFicheroSala.mockResolvedValueOnce({ ok: true });

    render(
      <PanelFicheros
        salaId={SALA_ID}
        usuarioActualId="u-1"
        esAdmin={false}
        ficherosIniciales={[ficheroPdf, ficheroPng]}
      />
    );

    await u.click(screen.getByRole('button', { name: 'Ver todo' }));

    const modal = screen.getByRole('dialog', { name: 'Todos los archivos de la sesión' });
    expect(within(modal).getByText(/PDF · 1 MB · @ana/)).toBeTruthy();
    expect(within(modal).queryByRole('button', { name: 'Eliminar Esquema.png del listado' })).toBeNull();

    // Descargar desde el modal
    await u.click(within(modal).getByRole('button', { name: /^Tema1\.pdf/ }));
    await waitFor(() => expect(clickAnchor).toHaveBeenCalledTimes(1));

    // Eliminar desde el modal
    await u.click(within(modal).getByRole('button', { name: 'Eliminar Tema1.pdf del listado' }));
    await waitFor(() => expect(within(modal).queryByText('Tema1.pdf')).toBeNull());

    // Cerrar modal
    await u.click(within(modal).getByRole('button', { name: 'Cerrar listado completo' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('PanelFicheros: Realtime y ciclo de vida', () => {
  it('autentica el WebSocket, recarga al suscribirse y ante eventos Realtime, y limpia el canal', async () => {
    listarFicherosSala
      .mockResolvedValueOnce({ data: [ficheroPdf] })
      .mockResolvedValueOnce({ data: [ficheroPng, ficheroPdf] });

    const { unmount } = render(
      <PanelFicheros
        salaId={SALA_ID}
        usuarioActualId="u-1"
        esAdmin={false}
      />
    );

    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));
    expect(setAuth).toHaveBeenCalledWith('jwt-test');

    await act(async () => {
      onSubscribeStatus?.('SUBSCRIBED');
    });
    expect(await screen.findByText('Tema1.pdf')).toBeTruthy();

    await act(async () => {
      onRealtimeEvent?.();
    });
    expect(await screen.findByText('Esquema.png')).toBeTruthy();

    unmount();
    expect(removeChannel).toHaveBeenCalledTimes(1);
  });

  it('funciona sin access_token en sesión y cancela la suscripción si se desmonta antes', async () => {
    getSession.mockResolvedValueOnce({ data: { session: null } });
    const primero = render(
      <PanelFicheros
        salaId={SALA_ID}
        usuarioActualId="u-1"
        esAdmin={false}
      />
    );
    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));
    expect(setAuth).not.toHaveBeenCalled();
    primero.unmount();

    vi.clearAllMocks();
    let resolverSesion: (v: unknown) => void = () => {};
    getSession.mockReturnValueOnce(new Promise((r) => { resolverSesion = r; }));

    const segundo = render(
      <PanelFicheros
        salaId={SALA_ID}
        usuarioActualId="u-1"
        esAdmin={false}
      />
    );
    segundo.unmount();

    await act(async () => {
      resolverSesion({ data: { session: { access_token: 'tarde' } } });
    });

    expect(setAuth).not.toHaveBeenCalled();
    expect(subscribe).not.toHaveBeenCalled();
  });
});