// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

import ModalSalidaSala from '@/components/salas/ModalSalidaSala';
import type { ResumenSesion } from '@/lib/salas/sesiones-actions';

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