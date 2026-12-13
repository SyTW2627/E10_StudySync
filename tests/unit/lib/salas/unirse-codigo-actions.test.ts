import { describe, it, expect, vi, beforeEach } from 'vitest';
import { unirseConCodigo } from '@/lib/salas/unirse-codigo-actions';

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));
vi.mock('next/navigation', () => ({ redirect }));

const rpc = vi.fn();
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ rpc }),
}));

function form(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  return fd;
}

const prev = {};

beforeEach(() => vi.clearAllMocks());

describe('unirseConCodigo', () => {
  it('rechaza código vacío sin llegar a la base de datos', async () => {
    const r = await unirseConCodigo(prev, form({ codigo: '' }));
    expect(r.error).toBe('Introduce un código');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('rechaza un código de solo espacios', async () => {
    const r = await unirseConCodigo(prev, form({ codigo: '   ' }));
    expect(r.error).toBe('Introduce un código');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('normaliza el código: quita espacios y convierte a mayúsculas', async () => {
    rpc.mockResolvedValue({ data: { sala_id: 'sala-1' }, error: null });
    await unirseConCodigo(prev, form({ codigo: ' ab3x7qp ' }));
    expect(rpc).toHaveBeenCalledWith('unirse_sala_por_codigo', { p_codigo: 'AB3X7QP' });
  });

  it('redirige a la sala en caso de éxito', async () => {
    rpc.mockResolvedValue({ data: { sala_id: 'sala-abc' }, error: null });
    await unirseConCodigo(prev, form({ codigo: 'AB3X7QP' }));
    expect(redirect).toHaveBeenCalledWith('/sala/sala-abc');
  });

  it('traduce los errores conocidos del RPC', async () => {
    const casos = [
      { code: 'SL000', msg: 'Debes iniciar sesión' },
      { code: 'SL010', msg: 'Código inválido o sala no disponible' },
      { code: 'SL011', msg: 'La sala está llena' },
    ];
    for (const { code, msg } of casos) {
      rpc.mockResolvedValue({ data: null, error: { code, message: 'x' } });
      expect(
        (await unirseConCodigo(prev, form({ codigo: 'TESTCD' }))).error,
        `error para código RPC ${code}`
      ).toBe(msg);
    }
  });

  it('oculta detalles internos ante errores desconocidos', async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: 'XX000', message: 'detalle interno de la base de datos' },
    });
    const r = await unirseConCodigo(prev, form({ codigo: 'TESTCD' }));
    expect(r.error).toBe('Error inesperado');
    expect(r.error).not.toMatch(/interno/);
  });

  it('no redirige si el RPC devuelve error', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: 'SL010', message: 'x' } });
    await unirseConCodigo(prev, form({ codigo: 'TESTCD' }));
    expect(redirect).not.toHaveBeenCalled();
  });

  it('rechaza cuando el campo código no viene en el formulario', async () => {
    const r = await unirseConCodigo(prev, form({}));
    expect(r.error).toBe('Introduce un código');
    expect(rpc).not.toHaveBeenCalled();
  });
});