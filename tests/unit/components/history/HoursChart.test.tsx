import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import HoursChart, { minutosATexto, type DatoDia } from '@/components/history/HoursChart';

function mkDato(overrides: Partial<DatoDia> = {}): DatoDia {
  return {
    label: 'Lun',
    fecha: new Date('2024-03-11T10:00:00Z'),
    minutos: 0,
    sesionTop: null,
    esHoy: false,
    ...overrides,
  };
}

describe('minutosATexto', () => {
  it('devuelve "0 min" para cero minutos', () => {
    expect(minutosATexto(0)).toBe('0 min');
  });

  it('devuelve "0 min" para valores negativos', () => {
    expect(minutosATexto(-30)).toBe('0 min');
  });

  it('devuelve solo minutos cuando hay menos de 60', () => {
    expect(minutosATexto(45)).toBe('45 min');
  });

  it('devuelve solo minutos en el límite de 59', () => {
    expect(minutosATexto(59)).toBe('59 min');
  });

  it('devuelve solo horas cuando el valor es múltiplo exacto de 60', () => {
    expect(minutosATexto(60)).toBe('1 h');
    expect(minutosATexto(120)).toBe('2 h');
  });

  it('devuelve horas y minutos en el caso mixto', () => {
    expect(minutosATexto(90)).toBe('1 h 30 min');
    expect(minutosATexto(125)).toBe('2 h 5 min');
  });

  it('maneja valores grandes correctamente', () => {
    expect(minutosATexto(600)).toBe('10 h');
    expect(minutosATexto(605)).toBe('10 h 5 min');
  });
});

describe('HoursChart', () => {
  describe('renderizado básico', () => {
    it('renderiza sin errores con datos vacíos', () => {
      render(<HoursChart datos={[]} objetivoMin={60} />);
    });

    it('renderiza un elemento SVG', () => {
      const { container } = render(
        <HoursChart datos={[mkDato({ label: 'Lun' })]} objetivoMin={60} />,
      );
      expect(container.querySelector('svg')).toBeTruthy();
    });

    it('muestra las etiquetas del eje X para cada día', () => {
      const datos = [
        mkDato({ label: 'Lun' }),
        mkDato({ label: 'Mar' }),
        mkDato({ label: 'Mié' }),
      ];
      render(<HoursChart datos={datos} objetivoMin={60} />);
      expect(screen.getByText('Lun')).toBeTruthy();
      expect(screen.getByText('Mar')).toBeTruthy();
      expect(screen.getByText('Mié')).toBeTruthy();
    });

    it('la etiqueta del día actual se renderiza igual que las demás (es visible)', () => {
      const datos = [
        mkDato({ label: 'Hoy', esHoy: true }),
        mkDato({ label: 'Ayer', esHoy: false }),
      ];
      render(<HoursChart datos={datos} objetivoMin={60} />);
      expect(screen.getByText('Hoy')).toBeTruthy();
      expect(screen.getByText('Ayer')).toBeTruthy();
    });

    it('no renderiza barras cuando todos los días tienen 0 minutos', () => {
      const { container } = render(
        <HoursChart
          datos={[mkDato({ minutos: 0 }), mkDato({ label: 'Mar', minutos: 0 })]}
          objetivoMin={60}
        />,
      );
      const rects = container.querySelectorAll('rect:not([fill="transparent"])');
      expect(rects.length).toBe(0);
    });
  });

  describe('tooltip', () => {
    it('muestra el tiempo en el tooltip al hacer hover sobre una barra con minutos', async () => {
      const u = userEvent.setup();
      const { container } = render(
        <HoursChart
          datos={[mkDato({ label: 'Lun', minutos: 90 })]}
          objetivoMin={60}
        />,
      );
      const hoverZone = container.querySelector('rect[fill="transparent"]')!;
      await u.hover(hoverZone);
      await waitFor(() => expect(screen.getByText('1 h 30 min')).toBeTruthy());
    });

    it('no muestra tooltip al hacer hover sobre un día sin minutos', async () => {
      const u = userEvent.setup();
      const { container } = render(
        <HoursChart
          datos={[mkDato({ label: 'Lun', minutos: 0 })]}
          objetivoMin={60}
        />,
      );
      const hoverZone = container.querySelector('rect[fill="transparent"]')!;
      await u.hover(hoverZone);
      expect(container.querySelector('g[pointer-events="none"]')).toBeNull();
    });

    it('muestra el nombre de la sala en el tooltip cuando hay sesionTop', async () => {
      const u = userEvent.setup();
      const { container } = render(
        <HoursChart
          datos={[
            mkDato({
              label: 'Lun',
              minutos: 60,
              sesionTop: {
                id: 's1',
                sala_id: 'sala-1',
                sala_nombre: 'Sala Álgebra',
                asignatura_id: null,
                asignatura_nombre: null,
                entrada: new Date(),
                minutos: 60,
              },
            }),
          ]}
          objetivoMin={30}
        />,
      );
      const hoverZone = container.querySelector('rect[fill="transparent"]')!;
      await u.hover(hoverZone);
      await waitFor(() => expect(screen.getByText(/Sala Álgebra/)).toBeTruthy());
    });

    it('incluye el nombre de asignatura junto a la sala si está disponible', async () => {
      const u = userEvent.setup();
      const { container } = render(
        <HoursChart
          datos={[
            mkDato({
              label: 'Lun',
              minutos: 60,
              sesionTop: {
                id: 's1',
                sala_id: 'sala-1',
                sala_nombre: 'Sala React',
                asignatura_id: 42,
                asignatura_nombre: 'Prog. Web',
                entrada: new Date(),
                minutos: 60,
              },
            }),
          ]}
          objetivoMin={30}
        />,
      );
      const hoverZone = container.querySelector('rect[fill="transparent"]')!;
      await u.hover(hoverZone);
      await waitFor(() =>
        expect(screen.getByText(/Sala React · Prog\. Web/)).toBeTruthy(),
      );
    });

    it('oculta el tooltip al quitar el ratón de la barra', async () => {
      const u = userEvent.setup();
      const { container } = render(
        <HoursChart
          datos={[mkDato({ label: 'Lun', minutos: 90 })]}
          objetivoMin={60}
        />,
      );
      const hoverZone = container.querySelector('rect[fill="transparent"]')!;
      await u.hover(hoverZone);
      await waitFor(() => expect(screen.getByText('1 h 30 min')).toBeTruthy());

      await u.unhover(hoverZone);
      await waitFor(() => expect(screen.queryByText('1 h 30 min')).toBeNull());
    });
  });
});
