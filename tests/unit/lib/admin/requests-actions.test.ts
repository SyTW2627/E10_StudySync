import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetUser = vi.fn();
const mockUpdate = vi.fn();
const mockRevalidatePath = vi.fn();

const mockCfg = {
  rol: 'admin' as string | null,
  solicitudError: null as string | null,
  perfilUpdateError: null as string | null,
};

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: () => mockGetUser() },
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          single: async () => ({
            data: mockCfg.rol != null ? { rol: mockCfg.rol } : null,
          }),
        }),
      }),
      update: (data: Record<string, unknown>) => {
        mockUpdate(table, data);
        const err =
          table === 'solicitudes_profesor' && mockCfg.solicitudError
            ? { message: mockCfg.solicitudError }
            : table === 'perfiles' && mockCfg.perfilUpdateError
            ? { message: mockCfg.perfilUpdateError }
            : null;
        return { eq: async () => ({ error: err }) };
      },
    }),
  }),
}));

import { aprobarSolicitud, rechazarSolicitud } from '@/lib/admin/requests-actions';

beforeEach(() => {
  mockGetUser.mockReset();
  mockUpdate.mockReset();
  mockRevalidatePath.mockReset();

  mockCfg.rol = 'admin';
  mockCfg.solicitudError = null;
  mockCfg.perfilUpdateError = null;

  mockGetUser.mockResolvedValue({ data: { user: { id: 'admin-uid' } } });
});

describe('aprobarSolicitud', () => {
  describe('caso de éxito', () => {
    it('devuelve { error: null }', async () => {
      expect(await aprobarSolicitud('sol-1', 'user-1')).toEqual({ error: null });
    });

    it('actualiza solicitudes_profesor con estado "aprobada" y el id del admin', async () => {
      await aprobarSolicitud('sol-1', 'user-1');
      expect(mockUpdate).toHaveBeenCalledWith('solicitudes_profesor', {
        estado: 'aprobada',
        revisado_por: 'admin-uid',
      });
    });

    it('actualiza el perfil del solicitante con rol "profesor"', async () => {
      await aprobarSolicitud('sol-1', 'user-99');
      expect(mockUpdate).toHaveBeenCalledWith('perfiles', { rol: 'profesor' });
    });

    it('llama a revalidatePath("/admin")', async () => {
      await aprobarSolicitud('sol-1', 'user-1');
      expect(mockRevalidatePath).toHaveBeenCalledWith('/admin');
    });
  });

  describe('guards de autenticación', () => {
    it('devuelve { error: "No autenticado" } si no hay sesión', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });
      expect(await aprobarSolicitud('sol-1', 'user-1')).toEqual({ error: 'No autenticado' });
    });

    it('devuelve { error: "Sin permisos" } si el usuario no es admin', async () => {
      mockCfg.rol = 'estudiante';
      expect(await aprobarSolicitud('sol-1', 'user-1')).toEqual({ error: 'Sin permisos' });
    });

    it('no llama a revalidatePath si no hay sesión', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });
      await aprobarSolicitud('sol-1', 'user-1');
      expect(mockRevalidatePath).not.toHaveBeenCalled();
    });
  });

  describe('errores de base de datos', () => {
    it('devuelve el mensaje si falla el update en solicitudes_profesor', async () => {
      mockCfg.solicitudError = 'Fallo de BD';
      expect(await aprobarSolicitud('sol-1', 'user-1')).toEqual({ error: 'Fallo de BD' });
    });

    it('devuelve el mensaje si falla el update en perfiles', async () => {
      mockCfg.perfilUpdateError = 'No se pudo actualizar el perfil';
      expect(await aprobarSolicitud('sol-1', 'user-1')).toEqual({
        error: 'No se pudo actualizar el perfil',
      });
    });

    it('no llama a revalidatePath si falla el update en solicitudes_profesor', async () => {
      mockCfg.solicitudError = 'Error';
      await aprobarSolicitud('sol-1', 'user-1');
      expect(mockRevalidatePath).not.toHaveBeenCalled();
    });

    it('no llama a revalidatePath si falla el update en perfiles', async () => {
      mockCfg.perfilUpdateError = 'Error';
      await aprobarSolicitud('sol-1', 'user-1');
      expect(mockRevalidatePath).not.toHaveBeenCalled();
    });

    it('no actualiza perfiles si solicitudes_profesor ya falló', async () => {
      mockCfg.solicitudError = 'Error';
      await aprobarSolicitud('sol-1', 'user-1');
      expect(mockUpdate).not.toHaveBeenCalledWith('perfiles', expect.anything());
    });
  });
});

describe('rechazarSolicitud', () => {
  describe('caso de éxito', () => {
    it('devuelve { error: null }', async () => {
      expect(await rechazarSolicitud('sol-2')).toEqual({ error: null });
    });

    it('actualiza solicitudes_profesor con estado "rechazada" y el id del admin', async () => {
      await rechazarSolicitud('sol-2');
      expect(mockUpdate).toHaveBeenCalledWith('solicitudes_profesor', {
        estado: 'rechazada',
        revisado_por: 'admin-uid',
      });
    });

    it('llama a revalidatePath("/admin")', async () => {
      await rechazarSolicitud('sol-2');
      expect(mockRevalidatePath).toHaveBeenCalledWith('/admin');
    });
  });

  describe('guards de autenticación', () => {
    it('devuelve { error: "No autenticado" } si no hay sesión', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });
      expect(await rechazarSolicitud('sol-2')).toEqual({ error: 'No autenticado' });
    });

    it('devuelve { error: "Sin permisos" } si el usuario no es admin', async () => {
      mockCfg.rol = 'estudiante';
      expect(await rechazarSolicitud('sol-2')).toEqual({ error: 'Sin permisos' });
    });
  });

  describe('errores de base de datos', () => {
    it('devuelve el mensaje si falla el update', async () => {
      mockCfg.solicitudError = 'Error en la consulta';
      expect(await rechazarSolicitud('sol-2')).toEqual({ error: 'Error en la consulta' });
    });

    it('no llama a revalidatePath si falla el update', async () => {
      mockCfg.solicitudError = 'Error';
      await rechazarSolicitud('sol-2');
      expect(mockRevalidatePath).not.toHaveBeenCalled();
    });
  });
});
