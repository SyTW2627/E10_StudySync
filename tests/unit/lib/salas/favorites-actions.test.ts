import { beforeEach, describe, expect, it, vi } from 'vitest';
 
const mockGetUser = vi.fn();
const mockInsert = vi.fn();
const mockDelete = vi.fn();
 
const mockCfg = {
  deleteError: null as string | null,
  insertError: null as string | null,
};
 
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: () => mockGetUser() },
    from: () => ({
      delete: () => {
        mockDelete();
        return {
          eq: () => ({
            eq: async () => ({
              error: mockCfg.deleteError ? { message: mockCfg.deleteError } : null,
            }),
          }),
        };
      },
      insert: (data: Record<string, unknown>) => {
        mockInsert(data);
        return Promise.resolve({
          error: mockCfg.insertError ? { message: mockCfg.insertError } : null,
        });
      },
    }),
  }),
}));
 
import { toggleFavoritoAsignatura } from '@/lib/salas/favorites-actions';
 
beforeEach(() => {
  mockGetUser.mockReset();
  mockInsert.mockReset();
  mockDelete.mockReset();
  mockCfg.deleteError = null;
  mockCfg.insertError = null;
  mockGetUser.mockResolvedValue({ data: { user: { id: 'user-uid' } } });
});
 
describe('guard de autenticación', () => {
  it('devuelve { error: "No autenticado" } si no hay sesión', async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null } });
    expect(await toggleFavoritoAsignatura(1, false)).toEqual({ error: 'No autenticado' });
  });
 
  it('no llama a insert ni a delete si no hay sesión', async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null } });
    await toggleFavoritoAsignatura(1, false);
    expect(mockInsert).not.toHaveBeenCalled();
    expect(mockDelete).not.toHaveBeenCalled();
  });
});
 
describe('marcar como favorita (esFavorita = false)', () => {
  it('devuelve { error: null } en éxito', async () => {
    expect(await toggleFavoritoAsignatura(42, false)).toEqual({ error: null });
  });
 
  it('llama a insert con el user_id y el asignatura_id correctos', async () => {
    await toggleFavoritoAsignatura(42, false);
    expect(mockInsert).toHaveBeenCalledWith({ user_id: 'user-uid', asignatura_id: 42 });
  });
 
  it('no llama a delete', async () => {
    await toggleFavoritoAsignatura(42, false);
    expect(mockDelete).not.toHaveBeenCalled();
  });
 
  it('devuelve el mensaje de error si falla el insert', async () => {
    mockCfg.insertError = 'Duplicate key value';
    expect(await toggleFavoritoAsignatura(42, false)).toEqual({ error: 'Duplicate key value' });
  });
});
 
describe('desmarcar como favorita (esFavorita = true)', () => {
  it('devuelve { error: null } en éxito', async () => {
    expect(await toggleFavoritoAsignatura(42, true)).toEqual({ error: null });
  });
 
  it('llama a delete, no a insert', async () => {
    await toggleFavoritoAsignatura(42, true);
    expect(mockDelete).toHaveBeenCalledOnce();
    expect(mockInsert).not.toHaveBeenCalled();
  });
 
  it('devuelve el mensaje de error si falla el delete', async () => {
    mockCfg.deleteError = 'Row not found';
    expect(await toggleFavoritoAsignatura(42, true)).toEqual({ error: 'Row not found' });
  });
});
 
