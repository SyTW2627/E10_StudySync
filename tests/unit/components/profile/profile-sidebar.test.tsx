// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const push = vi.fn();
const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh }) }));

const eq = vi.fn();
const update = vi.fn();
const from = vi.fn();
const signOut = vi.fn();
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({ from, auth: { signOut } }),
}));

import { ProfileSidebar, type ProfileData } from '@/components/profile/profile-sidebar';
import type { AmigoModal } from '@/components/profile/FriendsModal';

const amigo = (n: number, extra: Partial<AmigoModal> = {}): AmigoModal => ({
  id: `a${n}`,
  nombre: `Amigo${n} Apellido`,
  avatar_url: null,
  color: '#123456',
  online: false,
  ...extra,
});

function perfil(extra: Partial<ProfileData> = {}): ProfileData {
  const todos = [amigo(1, { online: true }), amigo(2), amigo(3), amigo(4), amigo(5)];
  return {
    id: 'u1',
    nombre: 'María García',
    handle: 'mariag',
    avatar_url: null,
    grado_id: 1,
    grados: { nombre: 'Ingeniería Informática' },
    curso: 2,
    miembro_desde: 'enero 2025',
    stats: { horas: 42, pomodoros: 17, amigos: 5 },
    amigos_preview: todos.slice(0, 3),
    amigos_todos: todos,
    ...extra,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  eq.mockResolvedValue({ error: null });
  update.mockReturnValue({ eq });
  from.mockReturnValue({ update });
  signOut.mockResolvedValue({});
});
afterEach(cleanup);

describe('ProfileSidebar', () => {
  it('muestra nombre, handle, grado, curso y fecha de alta', () => {
    render(<ProfileSidebar profile={perfil()} />);
    expect(screen.getByRole('heading', { name: 'María García' })).toBeTruthy();
    expect(screen.getByText('@mariag')).toBeTruthy();
    expect(screen.getByText(/Ingeniería Informática · 2º curso/)).toBeTruthy();
    expect(screen.getByText('En StudySync desde enero 2025')).toBeTruthy();
    expect(screen.getByText('MG')).toBeTruthy();
  });

  it('sin grado ni curso muestra "Sin grado asignado" sin sufijo de curso', () => {
    render(<ProfileSidebar profile={perfil({ grados: null, curso: null })} />);
    expect(screen.getByText('Sin grado asignado')).toBeTruthy();
    expect(screen.queryByText(/º curso/)).toBeNull();
  });

  it('muestra las estadísticas', () => {
    render(<ProfileSidebar profile={perfil()} />);
    expect(screen.getByText('42h')).toBeTruthy();
    expect(screen.getByText('estudiadas')).toBeTruthy();
    expect(screen.getByText('17')).toBeTruthy();
    expect(screen.getByText('pomodoros')).toBeTruthy();
    expect(screen.getByText('amigos')).toBeTruthy();
    expect(screen.getByText('Amigos · 5')).toBeTruthy();
  });

  it('muestra las iniciales de los amigos de la vista previa y el resto como +N', () => {
    render(<ProfileSidebar profile={perfil()} />);
    expect(screen.getAllByText('AA')).toHaveLength(3);
    expect(screen.getByRole('button', { name: '+2' })).toBeTruthy();
  });

  it('sin amigos de más no muestra el botón +N', () => {
    const todos = [amigo(1), amigo(2)];
    render(
      <ProfileSidebar
        profile={perfil({ stats: { horas: 1, pomodoros: 1, amigos: 2 }, amigos_preview: todos, amigos_todos: todos })}
      />,
    );
    expect(screen.queryByRole('button', { name: /^\+\d+/ })).toBeNull();
  });

  it('"Ver todos" abre el modal de amigos y se puede cerrar', async () => {
    const u = userEvent.setup();
    render(<ProfileSidebar profile={perfil()} />);
    expect(screen.queryByRole('heading', { name: 'Amigos · 5' })).toBeNull();
    await u.click(screen.getByRole('button', { name: /Ver todos/ }));
    expect(screen.getByRole('heading', { name: 'Amigos · 5' })).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    // el único botón sin texto es el de cerrar del modal
    const cerrar = screen.getAllByRole('button').find((b) => !b.textContent?.trim()) as HTMLElement;
    await u.click(cerrar);
    expect(screen.queryByRole('heading', { name: 'Amigos · 5' })).toBeNull();
  });

  it('el botón +N también abre el modal de amigos', async () => {
    const u = userEvent.setup();
    render(<ProfileSidebar profile={perfil()} />);
    await u.click(screen.getByRole('button', { name: '+2' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
  });

  it('clic en el fondo del modal lo cierra', async () => {
    const u = userEvent.setup();
    render(<ProfileSidebar profile={perfil()} />);
    await u.click(screen.getByRole('button', { name: /Ver todos/ }));
    await u.click(document.querySelector('.fixed.inset-0.z-50.bg-black\\/40') as HTMLElement);
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });

  it('"Editar perfil" muestra el campo nombre y los botones de guardar y cancelar', async () => {
    const u = userEvent.setup();
    render(<ProfileSidebar profile={perfil()} />);
    await u.click(screen.getByRole('button', { name: /Editar perfil/ }));
    expect((screen.getByDisplayValue('María García') as HTMLInputElement).value).toBe('María García');
    expect(screen.getByRole('button', { name: /Guardar/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Cancelar/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Editar perfil/ })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'María García' })).toBeNull();
  });

  it('cancelar descarta los cambios y restaura el nombre original', async () => {
    const u = userEvent.setup();
    render(<ProfileSidebar profile={perfil()} />);
    await u.click(screen.getByRole('button', { name: /Editar perfil/ }));
    const input = screen.getByDisplayValue('María García');
    await u.clear(input);
    await u.type(input, 'Otro Nombre');
    // las iniciales siguen al nombre mientras se edita
    expect(screen.getByText('ON')).toBeTruthy();
    await u.click(screen.getByRole('button', { name: /Cancelar/ }));
    expect(screen.getByRole('heading', { name: 'María García' })).toBeTruthy();
    expect(screen.getByText('MG')).toBeTruthy();
    expect(from).not.toHaveBeenCalled();
  });

  it('guardar actualiza el perfil en supabase, refresca y sale de la edición', async () => {
    const u = userEvent.setup();
    render(<ProfileSidebar profile={perfil()} />);
    await u.click(screen.getByRole('button', { name: /Editar perfil/ }));
    const input = screen.getByDisplayValue('María García');
    await u.clear(input);
    await u.type(input, 'María Nueva');
    await u.click(screen.getByRole('button', { name: /Guardar/ }));

    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(from).toHaveBeenCalledWith('perfiles');
    expect(update).toHaveBeenCalledWith({ nombre: 'María Nueva' });
    expect(eq).toHaveBeenCalledWith('id', 'u1');
    expect(await screen.findByRole('heading', { name: 'María Nueva' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Editar perfil/ })).toBeTruthy();
  });

  it('mientras guarda deshabilita los botones y muestra "Guardando…"', async () => {
    const u = userEvent.setup();
    let terminar: (v: unknown) => void = () => {};
    eq.mockReturnValue(new Promise((r) => { terminar = r; }));
    render(<ProfileSidebar profile={perfil()} />);
    await u.click(screen.getByRole('button', { name: /Editar perfil/ }));
    await u.click(screen.getByRole('button', { name: /Guardar/ }));
    const guardando = await screen.findByRole('button', { name: /Guardando/ });
    expect((guardando as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: /Cancelar/ }) as HTMLButtonElement).disabled).toBe(true);
    terminar({ error: null });
    await waitFor(() => expect(screen.queryByRole('button', { name: /Guardando/ })).toBeNull());
  });

  it('si supabase falla, registra el error, no refresca y sale de la edición', async () => {
    const u = userEvent.setup();
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    eq.mockResolvedValue({ error: { message: 'boom' } });
    render(<ProfileSidebar profile={perfil()} />);
    await u.click(screen.getByRole('button', { name: /Editar perfil/ }));
    await u.click(screen.getByRole('button', { name: /Guardar/ }));
    await waitFor(() => expect(spy).toHaveBeenCalledWith('Error al guardar perfil:', 'boom'));
    expect(refresh).not.toHaveBeenCalled();
    expect(await screen.findByRole('button', { name: /Editar perfil/ })).toBeTruthy();
    spy.mockRestore();
  });

  it('"Cerrar sesión" cierra la sesión y vuelve al inicio', async () => {
    const u = userEvent.setup();
    render(<ProfileSidebar profile={perfil()} />);
    await u.click(screen.getByRole('button', { name: /Cerrar sesión/ }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/'));
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
