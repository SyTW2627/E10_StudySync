// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { ElementType } from 'react';

import {
  ProfileContent,
  type ActividadDia,
  type HoraAsignatura,
  type Logro,
  type HeatmapStats,
} from '@/components/profile/profile-content';

afterEach(cleanup);

const Icono: ElementType = ({ className }: { className?: string }) => (
  <svg data-testid="icono-logro" className={className} />
);

const logro = (n: number, desbloqueado = true): Logro => ({
  id: `l${n}`,
  icono: 'x',
  IconoComponent: Icono,
  nombre: `Logro ${n}`,
  descripcion: `Descripción ${n}`,
  fecha: `0${n}/01/2026`,
  desbloqueado,
});

const stats: HeatmapStats = { mejor_dia: 'Martes', franja_favorita: 'Tarde', racha_maxima: 12 };

function actividad(minutos: number[]): ActividadDia[] {
  return minutos.map((m, i) => ({ fecha: `2026-01-${String(i + 1).padStart(2, '0')}`, minutos: m }));
}

const horas: HoraAsignatura[] = [
  { nombre: 'Programación I', horas: 30, color: '#111111' },
  { nombre: 'Álgebra', horas: 10, color: '#222222' },
];

function renderContent(props: Partial<Parameters<typeof ProfileContent>[0]> = {}) {
  return render(
    <ProfileContent
      actividad={actividad([0, 10, 45, 90, 200])}
      horas_asignatura={horas}
      logros={[logro(1), logro(2, false)]}
      heatmap_stats={stats}
      {...props}
    />,
  );
}

describe('ProfileContent', () => {
  it('muestra los títulos de las tres tarjetas', () => {
    renderContent();
    expect(screen.getByRole('heading', { name: 'Actividad de estudio' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Horas por asignatura' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Logros destacados' })).toBeTruthy();
  });

  it('muestra las estadísticas del mapa de calor', () => {
    renderContent();
    expect(screen.getByText('Mejor día')).toBeTruthy();
    expect(screen.getByText('Martes')).toBeTruthy();
    expect(screen.getByText('Franja favorita')).toBeTruthy();
    expect(screen.getByText('Tarde')).toBeTruthy();
    expect(screen.getByText('Racha máxima')).toBeTruthy();
    expect(screen.getByText('12 días')).toBeTruthy();
  });

  it('muestra las etiquetas de los días de la semana y la leyenda', () => {
    renderContent();
    for (const d of ['L', 'M', 'X', 'J', 'V', 'S', 'D']) {
      expect(screen.getByText(d)).toBeTruthy();
    }
    expect(screen.getByText('Menos')).toBeTruthy();
    expect(screen.getByText('Más')).toBeTruthy();
  });

  it('cada día del mapa de calor lleva su fecha y horas en el título', () => {
    renderContent({ actividad: actividad([0, 90, 45]) });
    expect(screen.getByTitle('2026-01-01: 0h')).toBeTruthy();
    expect(screen.getByTitle('2026-01-02: 1.5h')).toBeTruthy();
    expect(screen.getByTitle('2026-01-03: 0.8h')).toBeTruthy();
  });

  it('colorea cada día según la intensidad de minutos', () => {
    renderContent({ actividad: actividad([0, 10, 45, 90, 200]) });
    const color = (t: string) => (screen.getByTitle(t) as HTMLElement).style.backgroundColor;
    const esperado = (hex: string) => {
      const el = document.createElement('div');
      el.style.backgroundColor = hex;
      return el.style.backgroundColor;
    };
    expect(color('2026-01-01: 0h')).toBe(esperado('#eeeaf8'));
    expect(color('2026-01-02: 0.2h')).toBe(esperado('#c9b8e8'));
    expect(color('2026-01-03: 0.8h')).toBe(esperado('#a98dd3'));
    expect(color('2026-01-04: 1.5h')).toBe(esperado('#8b65bf'));
    expect(color('2026-01-05: 3.3h')).toBe(esperado('#824C71'));
  });

  it('reparte la actividad en 16 semanas como máximo y descarta lo que sobra', () => {
    const { container } = renderContent({ actividad: actividad(Array.from({ length: 120 }, () => 10)) });
    expect(container.querySelectorAll('[title^="2026-01-"]')).toHaveLength(112);
  });

  it('sin actividad no pinta ningún día pero sigue mostrando el resto', () => {
    const { container } = renderContent({ actividad: [] });
    expect(container.querySelectorAll('[title]')).toHaveLength(0);
    expect(screen.getByText('Mejor día')).toBeTruthy();
  });

  it('muestra horas por asignatura con su ancho proporcional', () => {
    const { container } = renderContent();
    expect(screen.getByText('Programación I')).toBeTruthy();
    expect(screen.getByText('30h')).toBeTruthy();
    expect(screen.getByText('Álgebra')).toBeTruthy();
    expect(screen.getByText('10h')).toBeTruthy();
    const barras = container.querySelectorAll<HTMLElement>('.rounded-full.transition-all');
    expect(barras).toHaveLength(2);
    expect(barras[0].style.width).toBe('75%');
    expect(barras[1].style.width).toBe('25%');
  });

  it('sin asignaturas no muestra ninguna fila', () => {
    renderContent({ horas_asignatura: [] });
    expect(screen.getByRole('heading', { name: 'Horas por asignatura' })).toBeTruthy();
    expect(screen.queryByText('Programación I')).toBeNull();
  });

  it('cuenta los logros desbloqueados y solo muestra esos', () => {
    renderContent({ logros: [logro(1), logro(2, false), logro(3)] });
    expect(screen.getByText('2 de 3')).toBeTruthy();
    expect(screen.getByText('Logro 1')).toBeTruthy();
    expect(screen.getByText('Descripción 1')).toBeTruthy();
    expect(screen.getByText('01/01/2026')).toBeTruthy();
    expect(screen.queryByText('Logro 2')).toBeNull();
    expect(screen.getByText('Logro 3')).toBeTruthy();
    expect(screen.getAllByTestId('icono-logro')).toHaveLength(2);
  });

  it('destaca como máximo tres logros desbloqueados', () => {
    renderContent({ logros: [logro(1), logro(2), logro(3), logro(4), logro(5)] });
    expect(screen.getByText('5 de 5')).toBeTruthy();
    expect(screen.getAllByTestId('icono-logro')).toHaveLength(3);
    expect(screen.queryByText('Logro 4')).toBeNull();
  });

  it('sin logros muestra 0 de 0', () => {
    renderContent({ logros: [] });
    expect(screen.getByText('0 de 0')).toBeTruthy();
    expect(screen.queryAllByTestId('icono-logro')).toHaveLength(0);
  });
});
