import { beforeEach, describe, expect, it, vi } from 'vitest';

const createClient = vi.fn();
vi.mock('@/lib/supabase/server', () => ({
  createClient: () => createClient(),
}));

const sincronizarPermisosVozSala = vi.fn();
vi.mock('@/lib/voice/voice-permissions', () => ({
  sincronizarPermisosVozSala: (...args: unknown[]) => sincronizarPermisosVozSala(...args),
}));

import { POST } from '@/app/api/salas/[id]/voz/sincronizar/route';

function crearSupabaseMock(opciones?: {
  user?: { id: string } | null;
  participacion?: { perfil_id: string } | null;
  fase?: string | null;
}) {
  const consulta = (resultado: unknown) => {
    const cadena = {
      select: vi.fn(() => cadena),
      eq: vi.fn(() => cadena),
      maybeSingle: vi.fn().mockResolvedValue({ data: resultado, error: null }),
    };
    return cadena;
  };

  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: opciones?.user !== undefined ? opciones.user : { id: 'u-1' } },
      }),
    },
    from: vi.fn((tabla: string) =>
      tabla === 'participantes'
        ? consulta(opciones?.participacion !== undefined ? opciones.participacion : { perfil_id: 'u-1' })
        : consulta(opciones?.fase === null ? null : { fase: opciones?.fase ?? 'estudio' })
    ),
  };
}

const peticion = () => new Request('http://localhost/api/salas/s-1/voz/sincronizar', { method: 'POST' });

beforeEach(() => {
  vi.clearAllMocks();
  sincronizarPermisosVozSala.mockResolvedValue(3);
});

describe('POST /api/salas/[id]/voz/sincronizar', () => {
  it('devuelve 400 si falta la sala', async () => {
    const res = await POST(peticion(), { params: Promise.resolve({ id: '' }) });
    expect(res.status).toBe(400);
  });

  it('devuelve 401 sin sesión', async () => {
    createClient.mockResolvedValueOnce(crearSupabaseMock({ user: null }));
    const res = await POST(peticion(), { params: Promise.resolve({ id: 's-1' }) });
    expect(res.status).toBe(401);
    expect(sincronizarPermisosVozSala).not.toHaveBeenCalled();
  });

  it('devuelve 403 si no es participante de la sala', async () => {
    createClient.mockResolvedValueOnce(crearSupabaseMock({ participacion: null }));
    const res = await POST(peticion(), { params: Promise.resolve({ id: 's-1' }) });
    expect(res.status).toBe(403);
    expect(sincronizarPermisosVozSala).not.toHaveBeenCalled();
  });

  it('aplica la fase que dice la base de datos', async () => {
    createClient.mockResolvedValueOnce(crearSupabaseMock({ fase: 'descanso_corto' }));
    const res = await POST(peticion(), { params: Promise.resolve({ id: 's-1' }) });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, actualizados: 3 });
    expect(sincronizarPermisosVozSala).toHaveBeenCalledWith('s-1', 'descanso_corto');
  });

  it('sin Pomodoro trata la sala como en estudio (sin fase)', async () => {
    createClient.mockResolvedValueOnce(crearSupabaseMock({ fase: null }));
    await POST(peticion(), { params: Promise.resolve({ id: 's-1' }) });
    expect(sincronizarPermisosVozSala).toHaveBeenCalledWith('s-1', undefined);
  });
});
