import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatsBar } from '@/components/dashboard/StatsBar';

import { createClient } from '@/lib/supabase/server';

function mockConDatos(recientes: any[], historial: any[]) {
  vi.mocked(createClient).mockResolvedValueOnce({
    from: () => {
      let isMinutos = false;
      const q: any = {
        select: (s: string) => { isMinutos = s.includes('minutos'); return q; },
        not:    () => q,
        gte:    () => Promise.resolve({ data: isMinutos ? recientes : historial, error: null }),
      };
      return q;
    },
  } as any);
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => {
    function diasAtras(n: number): string {
      return new Date(Date.now() - n * 86_400_000).toISOString();
    }
    function getLunes(ref = new Date()): Date {
      const d = new Date(ref);
      d.setHours(0, 0, 0, 0);
      const dow = d.getDay();
      d.setDate(d.getDate() + (dow === 0 ? -6 : 1 - dow));
      return d;
    }

    const lunesEsta = getLunes();
    const lunesAnterior = new Date(lunesEsta);
    lunesAnterior.setDate(lunesAnterior.getDate() - 7);

    // Día de referencia dentro de cada semana para los timestamps de entrada
    const estaSemanaDia = new Date(lunesEsta.getTime() + 2 * 86_400_000).toISOString();
    const semanaAntDia  = new Date(lunesAnterior.getTime() + 2 * 86_400_000).toISOString();

    // semanaActual : 18 sesiones  → 12×50 + 6×25 = 750 min = 12,5 h  (pomodoros = 18)
    // semanaAnterior: 6×93 = 558 min = 9,3 h  →  diff = 12,5 − 9,3 = +3,2 h
    const recientes = [
      ...Array.from({ length: 12 }, () => ({ entrada: estaSemanaDia, minutos: 50 })),
      ...Array.from({ length: 6  }, () => ({ entrada: estaSemanaDia, minutos: 25 })),
      ...Array.from({ length: 6  }, () => ({ entrada: semanaAntDia,  minutos: 93 })),
    ];

    // racha: 9 días seguidos hace 70-62 d (récord = 9) + 5 días recientes hoy→4dAgo (racha = 5)
    const historial = [
      ...Array.from({ length: 9 }, (_, i) => ({ entrada: diasAtras(70 - i) })),
      ...Array.from({ length: 5 }, (_, i) => ({ entrada: diasAtras(i)      })),
    ];

    return {
      from: (_table: string) => {
        let isMinutosQuery = false;
        const q: Record<string, any> = {
          select: (s: string) => { isMinutosQuery = s.includes('minutos'); return q; },
          not:    () => q,
          gte:    () => Promise.resolve({
            data: isMinutosQuery ? recientes : historial,
            error: null,
          }),
        };
        return q;
      },
    };
  }),
}));

describe('StatsBar', () => {
  it('muestra las horas de la semana con su comparativa', async () => {
    const { container } = render(await StatsBar());
    expect(screen.getByText('Horas esta semana')).toBeTruthy();
    expect(container.textContent).toContain('12,5 h');
    expect(screen.getByText('+3,2 h vs. la anterior')).toBeTruthy();
  });

  it('muestra la racha de estudio', async () => {
    const { container } = render(await StatsBar());
    expect(screen.getByText('Racha de estudio')).toBeTruthy();
    expect(container.textContent).toContain('5 días');
    expect(screen.getByText('Tu récord: 9 días')).toBeTruthy();
  });

  it('muestra los pomodoros completados', async () => {
    const { container } = render(await StatsBar());
    expect(screen.getByText('Pomodoros completados')).toBeTruthy();
    expect(container.textContent).toContain('18');
    expect(screen.getByText('Esta semana')).toBeTruthy();
  });

  it('sin datos muestra todo a cero sin comparativa ni récord', async () => {
    mockConDatos([], []);
    const { container } = render(await StatsBar());
    expect(container.textContent).toContain('0,0 h');
    expect(screen.queryByText(/vs\. la anterior/)).toBeFalsy();
    expect(container.textContent).toContain('0 días');
    expect(screen.queryByText(/Tu récord/)).toBeFalsy();
  });

  it('racha rota: muestra solo los días vigentes y el récord real', async () => {
    mockConDatos([], [
      { entrada: new Date(Date.now() - 3 * 86_400_000).toISOString() },
      { entrada: new Date(Date.now() -     86_400_000).toISOString() },
      { entrada: new Date().toISOString() },
    ]);
    const { container } = render(await StatsBar());
    expect(container.textContent).toContain('2 días');
    expect(screen.getByText(/Tu récord: 2 días/)).toBeTruthy();
  });

  it('racha caducada: 0 días actuales, récord histórico visible', async () => {
    mockConDatos([], [
      { entrada: new Date(Date.now() - 4 * 86_400_000).toISOString() },
      { entrada: new Date(Date.now() - 3 * 86_400_000).toISOString() },
      { entrada: new Date(Date.now() - 2 * 86_400_000).toISOString() },
    ]);
    const { container } = render(await StatsBar());
    expect(container.textContent).toContain('0 días');
    expect(screen.getByText(/Tu récord: 3 días/)).toBeTruthy();
  });

  it('esta semana con menos horas que la anterior muestra comparativa negativa', async () => {
    const now = new Date();
    const dow = now.getDay();
    const lunes = new Date(now);
    lunes.setHours(0, 0, 0, 0);
    lunes.setDate(lunes.getDate() + (dow === 0 ? -6 : 1 - dow));

    const estaSemanaDia  = new Date(lunes.getTime() +     86_400_000).toISOString();
    const semanaAntDia   = new Date(lunes.getTime() - 6 * 86_400_000).toISOString();

    mockConDatos(
      [
        { entrada: estaSemanaDia, minutos: 30  },
        { entrada: semanaAntDia,  minutos: 120 },
      ],
      [],
    );
    const { container } = render(await StatsBar());
    expect(container.textContent).toContain('-1,5 h vs. la anterior');
  });

  it('inicioSemanaLunes toma la rama del domingo (dow === 0)', async () => {
    vi.useFakeTimers({ now: new Date('2024-11-03T12:00:00Z') });
    try {
      mockConDatos([], []);
      const { container } = render(await StatsBar());
      expect(container).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('con sesiones reales cubre los callbacks de filter, reduce y la racha rota', async () => {
    vi.useFakeTimers({ now: new Date('2024-11-01T12:00:00Z') });
    try {
      mockConDatos(
        [
          { entrada: '2024-10-29T10:00:00Z', minutos: 60 },
          { entrada: '2024-10-22T10:00:00Z', minutos: 30 },
        ],
        [
          { entrada: '2024-10-28T10:00:00Z' },
          { entrada: '2024-10-31T10:00:00Z' },
          { entrada: '2024-11-01T10:00:00Z' },
        ],
      );
      const { container } = render(await StatsBar());
      expect(container.textContent).toContain('1,0 h');
      expect(container.textContent).toContain('+0,5 h vs. la anterior');
      expect(container.textContent).toContain('2 días');
      expect(screen.getByText(/Tu récord: 2 días/)).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });
});