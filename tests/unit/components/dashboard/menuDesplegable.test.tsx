// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const push = vi.fn();
const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock('next/link', () => ({
  // El clic no debe navegar de verdad en jsdom: se conserva el onClick del componente
  default: ({ href, children, onClick, ...r }: { href: string; children: React.ReactNode; onClick?: () => void }) => (
    <a href={href} {...r} onClick={(e) => { e.preventDefault(); onClick?.(); }}>{children}</a>
  ),
}));

// Supabase del navegador falso. Cada test rellena `tablas` y `errores`.
type Resp = { data?: unknown; error?: unknown };
let usuario: { id: string; email?: string } | null;
let tablas: Record<string, Resp>;
let errores: { update: unknown; delete: unknown };
const signOut = vi.fn();
const llamadas: { accion: string; tabla: string; valores?: unknown; filtro?: unknown }[] = [];

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: usuario } }), signOut: () => signOut() },
    from: (tabla: string) => {
      let accion = 'select';
      let valores: unknown;
      // 'perfiles' se consulta dos veces: la propia (maybeSingle) y la de los amigos (lista)
      const lista = tabla === 'perfiles' ? tablas.perfilesAmigos : tablas[tabla];
      const q: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'or', 'in', 'is', 'order']) q[m] = () => q;
      q.update = (v: unknown) => { accion = 'update'; valores = v; return q; };
      q.delete = () => { accion = 'delete'; return q; };
      q.match = (filtro: unknown) => {
        llamadas.push({ accion, tabla, valores, filtro });
        return Promise.resolve({ error: accion === 'update' ? errores.update : errores.delete });
      };
      q.maybeSingle = () => Promise.resolve(tablas.perfiles ?? { data: null });
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve(lista ?? { data: null }).then(ok);
      return q;
    },
  }),
}));

import MenuDesplegableUsuario from '@/components/dashboard/menuDesplegable';

const onClose = vi.fn();
const abrir = () => render(<MenuDesplegableUsuario onClose={onClose} />);

const solicitudes = [
  { solicitante_id: 'a1', receptor_id: 'u1', estado: 'aceptada' }, // Bea, amiga
  { solicitante_id: 'u1', receptor_id: 'a2', estado: 'aceptada' }, // Carlos, amigo
  { solicitante_id: 'a3', receptor_id: 'u1', estado: 'pendiente' }, // Dani, me ha pedido amistad
  { solicitante_id: 'u1', receptor_id: 'a4', estado: 'pendiente' }, // Eva: se la pedí yo
];
const perfilesAmigos = [
  { id: 'a1', nombre: 'Bea' },
  { id: 'a2', nombre: 'Carlos' },
  { id: 'a3', nombre: 'Dani' },
  { id: 'a4', nombre: 'Eva' },
];

function conAmigos() {
  tablas.amistades = { data: solicitudes };
  tablas.perfilesAmigos = { data: perfilesAmigos };
  tablas.participantes = { data: [{ usuario_id: 'a1', salas: { nombre: 'Álgebra' } }] };
}

// Los botones de aceptar/rechazar solo llevan icono: se localizan dentro de la tarjeta de la petición
function botonesDe(nombre: string) {
  const tarjeta = screen.getByText(nombre).closest('.bg-accent\\/10') as HTMLElement;
  const [aceptar, rechazar] = within(tarjeta).getAllByRole('button');
  return { aceptar, rechazar };
}

beforeEach(() => {
  vi.clearAllMocks();
  llamadas.length = 0;
  usuario = { id: 'u1', email: 'ana.perez@correo.es' };
  errores = { update: null, delete: null };
  tablas = {
    perfiles: { data: { nombre: 'ana', avatar_url: null } },
    usuario_logros: { data: [] },
    logros: { data: [] },
    amistades: { data: [] },
  };
});

describe('MenuDesplegableUsuario: perfil', () => {
  it('muestra "Cargando..." y, sin sesión, no llega a mostrar perfil ni quita el aviso', async () => {
    usuario = null;
    abrir();
    expect(screen.getByText('Cargando...')).toBeTruthy();
    await Promise.resolve();
    await Promise.resolve();
    expect(screen.getByText('Cargando...')).toBeTruthy();
    expect(screen.queryByText(/Nivel/)).toBeNull();
  });

  it('con un usuario nuevo: nivel 1, 0 / 500 XP, sin logros y sin amigos', async () => {
    abrir();
    expect(await screen.findByText('@ana')).toBeTruthy();
    expect(screen.getByText('Ingeniería')).toBeTruthy();
    expect(screen.getByText('Nivel 1')).toBeTruthy();
    expect(screen.getByText('0 / 500 XP')).toBeTruthy();
    expect(screen.getByText('500 XP para nivel 2')).toBeTruthy();
    expect(screen.getByText('Sin logros aún')).toBeTruthy();
    expect(screen.getByText('A')).toBeTruthy(); // inicial en lugar de avatar
    expect(screen.getByText('No tienes amigos añadidos.')).toBeTruthy();
    expect(screen.queryByText('Cargando...')).toBeNull();
  });

  it('si el perfil tiene avatar, lo muestra en vez de la inicial', async () => {
    tablas.perfiles = { data: { nombre: 'ana', avatar_url: 'https://cdn.test/ana.png' } };
    abrir();
    const img = await screen.findByAltText('Avatar');
    expect(img.getAttribute('src')).toBe('https://cdn.test/ana.png');
  });

  it('sin nombre en el perfil usa la parte local del correo y, sin correo, "Usuario"', async () => {
    tablas.perfiles = { data: null };
    const primero = abrir();
    expect(await screen.findByText('@ana.perez')).toBeTruthy();
    primero.unmount();

    usuario = { id: 'u1' };
    abrir();
    expect(await screen.findByText('@Usuario')).toBeTruthy();
  });

  it('calcula XP, nivel y progreso con los logros (horas x10, resto x30)', async () => {
    tablas.usuario_logros = { data: [
      { logro_id: 1, obtenido_en: '2026-01-02' },
      { logro_id: 2, obtenido_en: '2026-01-01' },
    ] };
    tablas.logros = { data: [
      { id: 1, tipo_metrica: 'horas', cantidad_requerida: 20, icono: 'zap' }, // 250
      { id: 2, tipo_metrica: 'salas', cantidad_requerida: 10, icono: 'moon' }, // 350
    ] };
    abrir();
    // 600 XP -> nivel 2, 100 / 500, faltan 400
    expect(await screen.findByText('Nivel 2')).toBeTruthy();
    expect(screen.getByText('100 / 500 XP')).toBeTruthy();
    expect(screen.getByText('400 XP para nivel 3')).toBeTruthy();
    expect(screen.getByText('+2 logros')).toBeTruthy();
  });

  it('muestra como máximo los 3 iconos más recientes y usa una estrella para iconos desconocidos', async () => {
    tablas.usuario_logros = { data: [1, 2, 3, 4, 5].map(id => ({ logro_id: id, obtenido_en: '2026-01-01' })) };
    tablas.logros = { data: [
      { id: 1, tipo_metrica: 'horas', cantidad_requerida: 1, icono: 'flame' },
      { id: 2, tipo_metrica: 'horas', cantidad_requerida: 1, icono: 'icono-raro' }, // desconocido -> Star
      { id: 3, tipo_metrica: 'horas', cantidad_requerida: 1, icono: null }, // sin icono: no se pinta
      { id: 4, tipo_metrica: 'horas', cantidad_requerida: 1, icono: 'trophy' },
      { id: 5, tipo_metrica: 'horas', cantidad_requerida: 1, icono: 'crown' }, // el 4º icono no cabe
    ] };
    const { container } = abrir();
    expect(await screen.findByText('+5 logros')).toBeTruthy();
    const iconos = container.querySelectorAll('.p-1\\.5.rounded-lg');
    expect(iconos).toHaveLength(3);
    expect(iconos[0].querySelector('svg')?.getAttribute('class')).toContain('lucide-flame');
    expect(iconos[1].querySelector('svg')?.getAttribute('class')).toContain('lucide-star');
    expect(iconos[2].querySelector('svg')?.getAttribute('class')).toContain('lucide-trophy');
    expect(container.querySelector('.lucide-crown')).toBeNull();
  });

  it('ignora logros del usuario que no están en el catálogo', async () => {
    tablas.usuario_logros = { data: [{ logro_id: 99, obtenido_en: '2026-01-01' }] };
    tablas.logros = { data: [{ id: 1, tipo_metrica: 'horas', cantidad_requerida: 1, icono: 'zap' }] };
    abrir();
    expect(await screen.findByText('+1 logros')).toBeTruthy();
    expect(screen.getByText('Nivel 1')).toBeTruthy();
    expect(screen.getByText('0 / 500 XP')).toBeTruthy();
  });

  it('si no llegan logros (null) no falla: sin logros y nivel 1', async () => {
    tablas.usuario_logros = { data: null };
    tablas.logros = { data: null };
    abrir();
    expect(await screen.findByText('Sin logros aún')).toBeTruthy();
  });
});

describe('MenuDesplegableUsuario: amigos', () => {
  it('separa amigos (conectados o no) de las peticiones recibidas y oculta las enviadas por mí', async () => {
    conAmigos();
    abrir();
    expect(await screen.findByText('Bea')).toBeTruthy();
    expect(screen.getByText('Estudiando en Álgebra')).toBeTruthy();
    expect(screen.getByText('Carlos')).toBeTruthy();
    expect(screen.getByText('Desconectado')).toBeTruthy();
    expect(screen.getByText('Dani')).toBeTruthy();
    expect(screen.getByText('Quiere ser tu amigo/a')).toBeTruthy();
    expect(screen.queryByText('Eva')).toBeNull();
    expect(screen.queryByText('No tienes amigos añadidos.')).toBeNull();
    expect(screen.queryByText('Cargando...')).toBeNull();
  });

  it('un amigo activo sin nombre de sala aparece en "Aula activa"; sin nombre de perfil, "Usuario"', async () => {
    tablas.amistades = { data: [{ solicitante_id: 'a1', receptor_id: 'u1', estado: 'aceptada' }] };
    tablas.perfilesAmigos = { data: [{ id: 'a1', nombre: null }] };
    tablas.participantes = { data: [{ usuario_id: 'a1', salas: null }] };
    abrir();
    expect(await screen.findByText('Usuario')).toBeTruthy();
    expect(screen.getByText('Estudiando en Aula activa')).toBeTruthy();
  });

  it('si no llega la actividad ni la relación, el amigo se trata como pendiente y desconectado', async () => {
    tablas.amistades = { data: [{ solicitante_id: 'a1', receptor_id: 'u1', estado: null }] };
    tablas.perfilesAmigos = { data: [{ id: 'a1', nombre: 'Bea' }] };
    tablas.participantes = { data: null };
    abrir();
    // estado null -> 'pendiente' y la pidió ella: aparece como petición recibida
    expect(await screen.findByText('Quiere ser tu amigo/a')).toBeTruthy();
  });

  it('si no se cargan los perfiles de los amigos, la lista queda vacía', async () => {
    tablas.amistades = { data: solicitudes };
    tablas.perfilesAmigos = { data: null };
    tablas.participantes = { data: [] };
    abrir();
    expect(await screen.findByText('No tienes amigos añadidos.')).toBeTruthy();
  });

  it('aceptar una petición la mueve a amigos y guarda el cambio con el filtro correcto', async () => {
    conAmigos();
    const u = userEvent.setup();
    abrir();
    await screen.findByText('Dani');
    await u.click(botonesDe('Dani').aceptar);
    await waitFor(() => expect(llamadas).toHaveLength(1));
    expect(llamadas[0]).toEqual({
      accion: 'update', tabla: 'amistades',
      valores: { estado: 'aceptada' },
      filtro: { solicitante_id: 'a3', receptor_id: 'u1' },
    });
    expect(screen.queryByText('Quiere ser tu amigo/a')).toBeNull();
    expect(screen.getByText('Dani')).toBeTruthy();
    expect(screen.getAllByText('Desconectado')).toHaveLength(2); // Carlos y Dani
  });

  it('si falla el guardado al aceptar, la petición vuelve a quedar pendiente', async () => {
    conAmigos();
    errores.update = { message: 'sin red' };
    const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
    const u = userEvent.setup();
    abrir();
    await screen.findByText('Dani');
    await u.click(botonesDe('Dani').aceptar);
    expect(await screen.findByText('Quiere ser tu amigo/a')).toBeTruthy();
    expect(consola).toHaveBeenCalledWith('Error al guardar la amistad:', { message: 'sin red' });
    consola.mockRestore();
  });

  it('aceptar sin sesión actualiza la vista pero no escribe en la base de datos', async () => {
    conAmigos();
    const u = userEvent.setup();
    abrir();
    await screen.findByText('Dani');
    usuario = null;
    await u.click(botonesDe('Dani').aceptar);
    await waitFor(() => expect(screen.queryByText('Quiere ser tu amigo/a')).toBeNull());
    expect(llamadas).toHaveLength(0);
  });

  it('rechazar una petición la quita de la lista y borra la fila', async () => {
    conAmigos();
    const u = userEvent.setup();
    abrir();
    await screen.findByText('Dani');
    await u.click(botonesDe('Dani').rechazar);
    await waitFor(() => expect(llamadas).toHaveLength(1));
    expect(llamadas[0]).toEqual({
      accion: 'delete', tabla: 'amistades', valores: undefined,
      filtro: { solicitante_id: 'a3', receptor_id: 'u1' },
    });
    expect(screen.queryByText('Dani')).toBeNull();
  });

  it('si falla el borrado al rechazar, la petición reaparece', async () => {
    conAmigos();
    errores.delete = { message: 'sin red' };
    const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
    const u = userEvent.setup();
    abrir();
    await screen.findByText('Dani');
    await u.click(botonesDe('Dani').rechazar);
    expect(await screen.findByText('Dani')).toBeTruthy();
    expect(consola).toHaveBeenCalledWith('Error al rechazar la petición:', { message: 'sin red' });
    consola.mockRestore();
  });

  it('rechazar sin sesión solo quita la petición de la vista', async () => {
    conAmigos();
    const u = userEvent.setup();
    abrir();
    await screen.findByText('Dani');
    usuario = null;
    await u.click(botonesDe('Dani').rechazar);
    await waitFor(() => expect(screen.queryByText('Dani')).toBeNull());
    expect(llamadas).toHaveLength(0);
  });
});

describe('MenuDesplegableUsuario: navegación y cierre', () => {
  it('muestra el botón de invitar a amigos', async () => {
    abrir();
    expect(await screen.findByRole('button', { name: 'Invitar a amigos' })).toBeTruthy();
  });

  it('pulsar fuera del menú (la capa transparente) lo cierra', async () => {
    const u = userEvent.setup();
    const { container } = abrir();
    await screen.findByText('@ana');
    await u.click(container.querySelector('.fixed.inset-0') as HTMLElement);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('"Ver perfil" y "Ajustes" enlazan a su página y cierran el menú', async () => {
    const u = userEvent.setup();
    abrir();
    const verPerfil = await screen.findByRole('link', { name: /Ver perfil/ });
    expect(verPerfil.getAttribute('href')).toBe('/profile');
    await u.click(verPerfil);
    const ajustes = screen.getByRole('link', { name: /Ajustes/ });
    expect(ajustes.getAttribute('href')).toBe('/ajustes');
    await u.click(ajustes);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('"Cerrar sesión" cierra la sesión, refresca y vuelve a la portada', async () => {
    const u = userEvent.setup();
    abrir();
    await u.click(await screen.findByRole('button', { name: /Cerrar sesión/ }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/'));
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
