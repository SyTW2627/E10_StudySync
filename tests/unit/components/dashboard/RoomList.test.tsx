// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RoomsList } from '@/components/dashboard/RoomList';
import { createClient } from '@/lib/supabase/server';

const SALAS: any[] = [
  {
    id: '1', nombre: 'Aula #234', descripcion: 'Sala de estudio',
    tipo: 'publica', limite_usuarios: 8, verificada: false, activa: true,
    asignatura_id: 'a1',
    asignaturas: { id: 'a1', nombre: 'MATEMÁTICA DISCRETA', codigo: 'MD101',
      grado_id: 'g1', grados: { id: 'g1', nombre: 'Ingeniería' } },
    participantes: [{ count: 3 }],
    pomodoro: [{ fase: 'estudio', en_marcha: true,
      inicio_ts: new Date().toISOString(), segundos_transcurridos: 0,
      minutos_estudio: 25, minutos_descanso_corto: 5, minutos_descanso_largo: 15 }],
  },
  {
    id: '2', nombre: 'Aula #898', descripcion: 'Sala de descanso',
    tipo: 'publica', limite_usuarios: 8, verificada: false, activa: true,
    asignatura_id: 'a2',
    asignaturas: { id: 'a2', nombre: 'CÁLCULO I', codigo: 'CAL101',
      grado_id: 'g1', grados: { id: 'g1', nombre: 'Ingeniería' } },
    participantes: [{ count: 2 }],
    pomodoro: [{ fase: 'descanso_corto', en_marcha: true,
      inicio_ts: new Date().toISOString(), segundos_transcurridos: 0,
      minutos_estudio: 25, minutos_descanso_corto: 5, minutos_descanso_largo: 15 }],
  },
  {
    id: '3', nombre: 'Aula #512', descripcion: 'Sala privada',
    tipo: 'privada', limite_usuarios: 10, verificada: false, activa: true,
    asignatura_id: 'a3',
    asignaturas: { id: 'a3', nombre: 'ÁLGEBRA', codigo: 'ALG101',
      grado_id: 'g1', grados: { id: 'g1', nombre: 'Ingeniería' } },
    participantes: [{ count: 6 }],
    pomodoro: [{ fase: 'estudio', en_marcha: true,
      inicio_ts: new Date().toISOString(), segundos_transcurridos: 0,
      minutos_estudio: 25, minutos_descanso_corto: 5, minutos_descanso_largo: 15 }],
  },
];

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => {
    const q: any = {
      select: () => q,
      eq:     () => q,
      in:     () => q,
      order:  () => q,
      limit:  () => Promise.resolve({ data: SALAS, error: null }),
    };
    return { from: () => q };
  }),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

async function pintar() {
  return render(await RoomsList({}));
}

describe('RoomList', () => {
  it('lista las tres salas de ejemplo con su nombre', async () => {
    await pintar();
    expect(screen.getByRole('heading', { name: 'Aula #234' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Aula #898' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Aula #512' })).toBeTruthy();
  });

  it('cada sala muestra su asignatura, estado y ocupación', async () => {
    await pintar();
    expect(screen.getByText('MATEMÁTICA DISCRETA')).toBeTruthy();
    expect(screen.getByText('CÁLCULO I')).toBeTruthy();
    expect(screen.getByText('Descansando')).toBeTruthy();
    expect(screen.getAllByText('Estudiando')).toHaveLength(2);
    expect(screen.getByText('6/10')).toBeTruthy();
  });

  it('mezcla salas públicas y privadas', async () => {
    await pintar();
    expect(screen.getAllByText('Pública')).toHaveLength(2);
    expect(screen.getAllByText('Privada')).toHaveLength(1);
  });

  it('termina con la tarjeta para crear una sala nueva', async () => {
    await pintar();
    expect(screen.getByText('Crear una sala nueva')).toBeTruthy();
    expect(screen.getByText('Empieza una sesión de estudio')).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(3);
  });

  it('muestra un aviso si Supabase devuelve error', async () => {
    vi.mocked(createClient).mockResolvedValueOnce({
      from: () => {
        const q: any = {
          select: () => q,
          eq:     () => q,
          order:  () => q,
          limit:  () => Promise.resolve({ data: null, error: { message: 'DB error' } }),
        };
        return q;
      },
    } as any);
    render(await RoomsList({}));
    expect(screen.getByText('No se pudieron cargar las salas.')).toBeTruthy();
  });

  it('muestra solo la tarjeta de nueva sala cuando no hay datos', async () => {
    vi.mocked(createClient).mockResolvedValueOnce({
      from: () => {
        const q: any = {
          select: () => q,
          eq: () => q,
          order: () => q,
          limit: () => Promise.resolve({ data: null, error: null }),
        };
        return q;
      },
    } as any);

    render(await RoomsList({}));

    expect(screen.getByText('Crear una sala nueva')).toBeTruthy();
    expect(screen.queryAllByRole('heading', { level: 3 })).toHaveLength(0);
  });

    it('en modo favoritos llama a .in() con los ids de asignatura', async () => {
    const inSpy = vi.fn();
    vi.mocked(createClient).mockResolvedValueOnce({
      from: () => {
        const q: any = {
          select: () => q,
          eq:     () => q,
          in:     (...args: any[]) => { inSpy(...args); return q; },
          order:  () => q,
          limit:  () => Promise.resolve({ data: SALAS, error: null }),
        };
        return q;
      },
    } as any);

    render(await RoomsList({ asignaturaIds: [1, 2], modo: 'favoritos' }));

    expect(inSpy).toHaveBeenCalledWith('asignatura_id', [1, 2]);
  });

  it('en modo recomendadas ordena las salas por número de participantes descendente', async () => {
    await pintar();
    const headings = screen.getAllByRole('heading', { level: 3 });
    expect(headings[0]).toHaveTextContent('Aula #512');
    expect(headings[1]).toHaveTextContent('Aula #234');
    expect(headings[2]).toHaveTextContent('Aula #898');
  });
});