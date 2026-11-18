// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const guardarGrado = vi.fn();
vi.mock('@/lib/auth/registro/register3-actions', () => ({ guardarGrado: (...a: unknown[]) => guardarGrado(...a) }));

// Supabase del navegador falso: lo que devuelva `respuesta` al pedir los grados
let respuesta: { data: unknown } = { data: [] };
const from = vi.fn();
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from: (tabla: string) => {
      from(tabla);
      const q: Record<string, unknown> = {};
      for (const m of ['select', 'order']) q[m] = () => q;
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve(respuesta).then(ok);
      return q;
    },
  }),
}));

import RegisterStep3 from '@/app/_components/RegisterStep3';

const GRADOS = [
  { id: 1, nombre: 'Ingeniería Informática' },
  { id: 2, nombre: 'Matemáticas' },
  { id: 3, nombre: 'Física' },
];

beforeEach(() => {
  vi.clearAllMocks();
  respuesta = { data: GRADOS };
});
afterEach(cleanup);

const empezar = () => screen.getByRole('button', { name: /empezar a estudiar|guardando/i }) as HTMLButtonElement;

describe('RegisterStep3: lista de grados', () => {
  it('muestra «Cargando grados…» y luego los grados pedidos a la tabla grados', async () => {
    render(<RegisterStep3 />);
    expect(screen.getByText('Cargando grados…')).toBeTruthy();
    expect(await screen.findByText('Matemáticas')).toBeTruthy();
    expect(screen.queryByText('Cargando grados…')).toBeNull();
    expect(from).toHaveBeenCalledWith('grados');
    expect(screen.getByText('Física')).toBeTruthy();
  });

  it('si la consulta no devuelve datos deja de cargar y no hay grados', async () => {
    respuesta = { data: null };
    render(<RegisterStep3 />);
    expect(await screen.findByText('Sin resultados.')).toBeTruthy();
    expect(screen.queryByText('Cargando grados…')).toBeNull();
  });

  it('el buscador filtra sin distinguir mayúsculas y avisa si no hay coincidencias', async () => {
    const u = userEvent.setup();
    render(<RegisterStep3 />);
    await screen.findByText('Matemáticas');
    await u.type(screen.getByPlaceholderText('Buscar entre los grados de la ULL'), 'INFOR');
    expect(screen.getByText('Ingeniería Informática')).toBeTruthy();
    expect(screen.queryByText('Matemáticas')).toBeNull();
    await u.type(screen.getByPlaceholderText('Buscar entre los grados de la ULL'), 'zzz');
    expect(screen.getByText('Sin resultados.')).toBeTruthy();
  });
});

describe('RegisterStep3: selección y envío', () => {
  it('el botón está desactivado hasta elegir grado y curso', async () => {
    const u = userEvent.setup();
    render(<RegisterStep3 />);
    await u.click(await screen.findByRole('button', { name: /Matemáticas/ }));
    expect(empezar().disabled).toBe(true); // falta el curso
    await u.click(screen.getByRole('button', { name: '2º' }));
    expect(empezar().disabled).toBe(false);
  });

  it('solo el curso elegido queda resaltado, y se puede cambiar', async () => {
    const u = userEvent.setup();
    render(<RegisterStep3 />);
    await screen.findByText('Matemáticas');
    await u.click(screen.getByRole('button', { name: '2º' }));
    expect(screen.getByRole('button', { name: '2º' }).className).toContain('bg-primary');
    expect(screen.getByRole('button', { name: '3º' }).className).not.toContain('bg-primary');
    await u.click(screen.getByRole('button', { name: '3º' }));
    expect(screen.getByRole('button', { name: '3º' }).className).toContain('bg-primary');
    expect(screen.getByRole('button', { name: '2º' }).className).not.toContain('bg-primary');
  });

  it('envía grado_id y curso a guardarGrado', async () => {
    const u = userEvent.setup();
    guardarGrado.mockResolvedValue({ ok: true });
    render(<RegisterStep3 />);
    await u.click(await screen.findByRole('button', { name: /Física/ }));
    await u.click(screen.getByRole('button', { name: '4º' }));
    await u.click(empezar());
    await waitFor(() => expect(guardarGrado).toHaveBeenCalledTimes(1));
    const datos = guardarGrado.mock.calls[0][0] as FormData;
    expect(datos.get('grado_id')).toBe('3');
    expect(datos.get('curso')).toBe('4');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('muestra el error del servidor', async () => {
    const u = userEvent.setup();
    guardarGrado.mockResolvedValue({ error: 'No hemos podido guardar tu grado.' });
    render(<RegisterStep3 />);
    await u.click(await screen.findByRole('button', { name: /Matemáticas/ }));
    await u.click(screen.getByRole('button', { name: '1º' }));
    await u.click(empezar());
    expect((await screen.findByRole('alert')).textContent).toBe('No hemos podido guardar tu grado.');
  });

  it('mientras guarda muestra «Guardando…» y deshabilita el botón', async () => {
    const u = userEvent.setup();
    let resolver: (v: unknown) => void = () => {};
    guardarGrado.mockReturnValue(new Promise((r) => { resolver = r; }));
    render(<RegisterStep3 />);
    await u.click(await screen.findByRole('button', { name: /Matemáticas/ }));
    await u.click(screen.getByRole('button', { name: '1º' }));
    await u.click(empezar());
    const enCurso = (await screen.findByRole('button', { name: 'Guardando…' })) as HTMLButtonElement;
    expect(enCurso.disabled).toBe(true);
    await act(async () => { resolver({ ok: true }); });
    expect(empezar().textContent).toBe('Empezar a estudiar →');
  });
});
