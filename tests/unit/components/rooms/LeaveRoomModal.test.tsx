// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FicheroSala } from '@/lib/ficheros/ficheros-service';

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

const descargarTodosLosFicheros = vi.fn();
vi.mock('@/lib/ficheros/ficheros-service', () => ({
  descargarTodosLosFicheros: (...a: unknown[]) => descargarTodosLosFicheros(...a),
}));

const supabaseMock = {};
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => supabaseMock,
}));

import ModalSalidaSala from '@/components/salas/ModalSalidaSala';
import type { ResumenSesion } from '@/lib/salas/sesiones-actions';

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

const resumenBase: ResumenSesion = {
  minutos: 45,
  xp_minutos: 45,
  xp_logros: 0,
  xp_ganada: 45,
  xp_anterior: 100,
  xp_total: 145,
  pomodoros: 2,
  companeros: 3,
  nuevos_logros: [],
};

const ficherosEjemplo: FicheroSala[] = [
  {
    id: 'f-1',
    sala_id: 'sala-1',
    subido_por: 'u-1',
    url: 'sala-1/1-tema1.pdf',
    nombre: 'Tema1.pdf',
    tipo_mime: 'application/pdf',
    tamano: 1024 * 1024, // 1 MB
    created_at: '2026-11-26T10:00:00Z',
    autor_nombre: 'ana',
  },
  {
    id: 'f-2',
    sala_id: 'sala-1',
    subido_por: 'u-2',
    url: 'sala-1/2-esquema.png',
    nombre: 'Esquema.png',
    tipo_mime: 'image/png',
    tamano: 0,
    created_at: '2026-11-26T10:05:00Z',
    autor_nombre: 'carlos',
  },
];

describe('ModalSalidaSala', () => {
  it('muestra los datos reales de la sesión, barra de XP y enlaces', () => {
    render(
      <ModalSalidaSala
        nombreUsuario="Pablo"
        nombreSala="Álgebra I"
        resumen={resumenBase}
      />
    );

    expect(screen.getByText('¡Buena sesión, Pablo!')).toBeTruthy();
    expect(screen.getByText('Has salido de Álgebra I')).toBeTruthy();
    expect(screen.getByText('45 min')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('Nivel 1')).toBeTruthy();
    expect(screen.getByText('+45 XP')).toBeTruthy();
    expect(screen.getByText('145 / 500 XP')).toBeTruthy();
    expect(screen.getByText('Te faltan 355 XP para llegar al nivel 2')).toBeTruthy();
    expect(screen.queryByText('¡Subiste de nivel!')).toBeNull();
    expect(screen.queryByText('¡Logro desbloqueado!')).toBeNull();
    expect(screen.queryByText('Archivos de la sesión')).toBeNull();
    expect(screen.getByText('La sesión se ha guardado en tu historial')).toBeTruthy();

    expect(screen.getByRole('link', { name: 'Ver historial' }).getAttribute('href')).toBe('/history');
    expect(screen.getByRole('link', { name: /Volver al inicio/ }).getAttribute('href')).toBe('/');
  });

  it('formatea correctamente horas exactas y horas con minutos', () => {
    const { rerender } = render(
      <ModalSalidaSala
        nombreUsuario="Pablo"
        nombreSala="Sala"
        resumen={{ ...resumenBase, minutos: 120 }}
      />
    );
    expect(screen.getByText('2 h')).toBeTruthy();

    rerender(
      <ModalSalidaSala
        nombreUsuario="Pablo"
        nombreSala="Sala"
        resumen={{ ...resumenBase, minutos: 135 }}
      />
    );
    expect(screen.getByText('2 h 15 min')).toBeTruthy();
  });

  it('muestra la insignia de subida de nivel y los logros desbloqueados (con icono conocido y fallback)', () => {
    const { container } = render(
      <ModalSalidaSala
        nombreUsuario="Pablo"
        nombreSala="Sala"
        resumen={{
          ...resumenBase,
          xp_anterior: 480,
          xp_ganada: 120,
          xp_total: 600,
          nuevos_logros: [
            {
              codigo: 'racha_5',
              nombre: 'Racha de 5 días',
              descripcion: 'Estudia cinco días seguidos',
              icono: 'flame',
              xp_recompensa: 200,
            },
            {
              codigo: 'raro',
              nombre: 'Logro misterioso',
              descripcion: 'Sin icono definido',
              icono: null,
              xp_recompensa: 50,
            },
          ],
        }}
      />
    );

    expect(screen.getByText('Nivel 2')).toBeTruthy();
    expect(screen.getByText('¡Subiste de nivel!')).toBeTruthy();
    expect(screen.getByText('100 / 500 XP')).toBeTruthy();
    expect(screen.getByText('Racha de 5 días')).toBeTruthy();
    expect(screen.getByText('+200 XP')).toBeTruthy();
    expect(screen.getByText('Logro misterioso')).toBeTruthy();
    expect(screen.getByText('+50 XP')).toBeTruthy();
    expect(container.querySelector('.lucide-flame')).toBeTruthy();
    expect(container.querySelector('.lucide-star')).toBeTruthy();
  });

  it('usa valores a 0 cuando resumen es null y muestra el aviso de error si falló el guardado', () => {
    render(
      <ModalSalidaSala
        nombreUsuario="Pablo"
        nombreSala="Sala"
        resumen={null}
        errorGuardado="Error de conexión"
      />
    );

    expect(screen.getByText('0 min')).toBeTruthy();
    expect(screen.getByText('No se pudo guardar la sesión: Error de conexión')).toBeTruthy();
    expect(screen.queryByText('La sesión se ha guardado en tu historial')).toBeNull();
  });
});

describe('ModalSalidaSala: descarga de ficheros y salida diferida', () => {
  it('muestra singular con 1 archivo y plural con varios, y ejecuta la descarga masiva', async () => {
    let resolverDescarga: (v: unknown) => void = () => {};
    descargarTodosLosFicheros.mockReturnValueOnce(
      new Promise((r) => {
        resolverDescarga = r;
      })
    );

    const { rerender } = render(
      <ModalSalidaSala
        nombreUsuario="Pablo"
        nombreSala="Álgebra I"
        resumen={resumenBase}
        ficheros={[ficherosEjemplo[0]]}
      />
    );

    expect(screen.getByText('Archivos de la sesión')).toBeTruthy();
    expect(screen.getByText('1 archivo · 1 MB')).toBeTruthy();

    rerender(
      <ModalSalidaSala
        nombreUsuario="Pablo"
        nombreSala="Álgebra I"
        resumen={resumenBase}
        ficheros={ficherosEjemplo}
      />
    );
    expect(screen.getByText('2 archivos · 1 MB')).toBeTruthy();

    const btnDescargar = screen.getByRole('button', { name: /Descargar todo/ });
    fireEvent.click(btnDescargar);

    expect(screen.getByText('Preparando...')).toBeTruthy();
    expect((btnDescargar as HTMLButtonElement).disabled).toBe(true);
    expect(descargarTodosLosFicheros).toHaveBeenCalledWith(
      supabaseMock,
      ficherosEjemplo,
      'Álgebra I'
    );

    await act(async () => {
      resolverDescarga({ ok: true });
    });

    expect(await screen.findByText('Descarga iniciada correctamente')).toBeTruthy();
  });

  it('muestra el error si falla la descarga de ficheros', async () => {
    const u = userEvent.setup();
    descargarTodosLosFicheros.mockResolvedValueOnce({
      error: 'No se pudo descargar ninguno de los archivos de la sala.',
    });

    render(
      <ModalSalidaSala
        nombreUsuario="Pablo"
        nombreSala="Álgebra I"
        resumen={resumenBase}
        ficheros={ficherosEjemplo}
      />
    );

    await u.click(screen.getByRole('button', { name: /Descargar todo/ }));

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(
      screen.getByText('No se pudo descargar ninguno de los archivos de la sala.')
    ).toBeTruthy();
  });

  it('intercepta los enlaces con onConfirmarSalida y evita clics repetidos mientras navega', async () => {
    let resolverSalida: () => void = () => {};
    const onConfirmarSalida = vi.fn().mockImplementationOnce(
      () =>
        new Promise<void>((r) => {
          resolverSalida = r;
        })
    );

    render(
      <ModalSalidaSala
        nombreUsuario="Pablo"
        nombreSala="Álgebra I"
        resumen={resumenBase}
        ficheros={ficherosEjemplo}
        onConfirmarSalida={onConfirmarSalida}
      />
    );

    const linkInicio = screen.getByRole('link', { name: /Volver al inicio/ });
    const linkHistorial = screen.getByRole('link', { name: 'Ver historial' });

    fireEvent.click(linkInicio);
    fireEvent.click(linkHistorial); // ignorado mientras está saliendo

    expect(screen.getByText('Saliendo...')).toBeTruthy();
    expect(onConfirmarSalida).toHaveBeenCalledTimes(1);
    expect(onConfirmarSalida).toHaveBeenCalledWith('/');

    await act(async () => {
      resolverSalida();
    });

    await waitFor(() => expect(screen.queryByText('Saliendo...')).toBeNull());

    onConfirmarSalida.mockResolvedValueOnce(undefined);
    fireEvent.click(linkHistorial);
    await waitFor(() => expect(onConfirmarSalida).toHaveBeenCalledWith('/history'));
  });
});