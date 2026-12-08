import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

let ruta = '/';
vi.mock('next/navigation', () => ({
  usePathname: () => ruta,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>
      {children}
    </a>
  ),
}));
vi.mock('next/image', () => ({
  default: ({ alt, src }: { alt: string; src: string }) => <img alt={alt} src={src} />,
}));

// El menú desplegable tiene sus propios tests: aquí es un doble con un botón para cerrarlo
vi.mock('@/components/dashboard/DropDownMenu', () => ({
  default: ({ onClose }: { onClose: () => void }) => (
    <div role="dialog" aria-label="Menú de usuario">
      <button onClick={onClose}>Cerrar menú</button>
    </div>
  ),
}));

// Respuestas de Supabase por tabla; cada test las ajusta
type Resp = { data?: unknown; count?: number | null };
let usuario: { id: string; email?: string } | null;
let tablas: Record<string, Resp>;
// Respuesta de la función estado_amigos()
let estadoAmigos: { data: unknown };

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: usuario } }),
      getSession: async () => ({ data: { session: null } }),
    },
    realtime: { setAuth: vi.fn() },
    channel: () => ({
      on() {
        return this;
      },
      subscribe() {
        return this;
      },
    }),
    removeChannel: vi.fn(),
    rpc: async (nombre: string) => (nombre === 'estado_amigos' ? estadoAmigos : { data: null }),
    from: (tabla: string) => {
      const r = tablas[tabla] ?? { data: null };
      const q: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'or', 'in', 'is', 'order', 'limit']) {
        q[m] = () => q;
      }
      q.maybeSingle = () => Promise.resolve(r);
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve(r).then(ok);
      return q;
    },
  }),
}));

import Header from '@/components/dashboard/Header';

beforeEach(() => {
  localStorage.clear();
  ruta = '/';
  usuario = { id: 'u1', email: 'ana.perez@correo.es' };
  tablas = {
    perfiles: { data: { nombre: 'ana', avatar_url: null } },
    usuario_logros: { data: [] },
    logros: { data: [] },
    amistades: { data: [] },
    participantes: { count: 0 },
    notificaciones: { data: [] },
  };
  estadoAmigos = { data: [] };
});

describe('Header', () => {
  it('muestra la marca y los enlaces de navegación con su destino', () => {
    render(<Header />);
    expect(screen.getByAltText('StudySync Logo').getAttribute('src')).toBe('/brand/logo.svg');
    expect(screen.getByText('StudySync')).toBeTruthy();
    // Los mismos enlaces en la barra de escritorio y en la de móvil
    for (const nombreNav of ['Navegación principal', 'Navegación móvil']) {
      const nav = within(screen.getByRole('navigation', { name: nombreNav }));
      expect(nav.getByRole('link', { name: 'Inicio' }).getAttribute('href')).toBe('/');
      expect(nav.getByRole('link', { name: 'Explorar salas' }).getAttribute('href')).toBe('/explore-rooms');
      expect(nav.getByRole('link', { name: 'Historial' }).getAttribute('href')).toBe('/history');
      expect(nav.getByRole('link', { name: 'Logros' }).getAttribute('href')).toBe('/logros');
    }
    expect(screen.getByRole('button', { name: 'Notificaciones' })).toBeTruthy();
    expect(screen.queryByText('3')).toBeNull();
  });

  it('resalta solo el enlace de la página actual', () => {
    ruta = '/logros';
    render(<Header />);
    for (const nombreNav of ['Navegación principal', 'Navegación móvil']) {
      const nav = within(screen.getByRole('navigation', { name: nombreNav }));
      expect(nav.getByRole('link', { name: 'Logros' }).className).toContain('bg-purple-100');
      expect(nav.getByRole('link', { name: 'Inicio' }).className).not.toContain('bg-purple-100');
    }
  });

  it('la barra móvil solo se muestra por debajo de md y la de escritorio a partir de md', () => {
    render(<Header />);
    expect(screen.getByRole('navigation', { name: 'Navegación móvil' }).className).toContain('md:hidden');
    expect(screen.getByRole('navigation', { name: 'Navegación principal' }).className).toMatch(/hidden md:flex/);
  });

  it('mientras carga muestra el esqueleto y aún no hay nombre de usuario', () => {
    const { container } = render(<Header />);
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
    expect(screen.queryByText(/@/)).toBeNull();
  });

  it('con el usuario cargado muestra su @nombre, iniciales, nivel 1 y 0 amigos en línea', async () => {
    render(<Header />);
    expect(await screen.findByText('@ana')).toBeTruthy();
    expect(screen.getByText('AN')).toBeTruthy();
    expect(screen.getByText(/Nivel 1 · 0 amigos en línea/)).toBeTruthy();
  });

  it('si el perfil no tiene nombre usa la parte local del correo', async () => {
    tablas.perfiles = { data: null };
    render(<Header />);
    expect(await screen.findByText('@ana.perez')).toBeTruthy();
    expect(screen.getByText('AN')).toBeTruthy();
  });

  it('sin nombre ni correo usa "Usuario"', async () => {
    usuario = { id: 'u1' };
    tablas.perfiles = { data: null };
    render(<Header />);
    expect(await screen.findByText('@Usuario')).toBeTruthy();
    expect(screen.getByText('US')).toBeTruthy();
  });

  it('calcula el nivel con la experiencia de los logros (horas x10, resto x30, logros desconocidos ignorados)', async () => {
    tablas.usuario_logros = { data: [{ logro_id: 1 }, { logro_id: 2 }, { logro_id: 99 }] };
    tablas.logros = {
      data: [
        { id: 1, tipo_metrica: 'horas', cantidad_requerida: 20 }, // 50 + 200 = 250
        { id: 2, tipo_metrica: 'salas', cantidad_requerida: 10 }, // 50 + 300 = 350
      ],
    };
    render(<Header />);
    // 600 XP -> nivel 2
    expect(await screen.findByText(/Nivel 2 ·/)).toBeTruthy();
  });

  it('cuenta solo los amigos en línea y usa el singular con uno solo', async () => {
    estadoAmigos = {
      data: [
        { amigo_id: 'a1', en_linea: true },
        { amigo_id: 'a2', en_linea: false },
      ],
    };
    render(<Header />);
    expect(await screen.findByText(/1 amigo en línea/)).toBeTruthy();
  });

  it('con varios amigos en línea usa el plural', async () => {
    estadoAmigos = {
      data: [
        { amigo_id: 'a1', en_linea: true },
        { amigo_id: 'a2', en_linea: true },
      ],
    };
    render(<Header />);
    expect(await screen.findByText(/2 amigos en línea/)).toBeTruthy();
  });

  it('si el estado de los amigos llega vacío (null) muestra 0', async () => {
    estadoAmigos = { data: null };
    render(<Header />);
    expect(await screen.findByText(/0 amigos en línea/)).toBeTruthy();
  });

  it('si no hay catálogo de logros ni logros del usuario, el nivel es 1 y no falla', async () => {
    tablas.logros = { data: null };
    tablas.usuario_logros = { data: null };
    render(<Header />);
    expect(await screen.findByText(/Nivel 1 ·/)).toBeTruthy();
  });

  it('sin sesión no carga nada y sigue el esqueleto', async () => {
    usuario = null;
    const { container } = render(<Header />);
    await Promise.resolve();
    await Promise.resolve();
    expect(screen.queryByText(/Nivel/)).toBeNull();
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
  });

  it('al pulsar el perfil se abre el menú y al cerrarlo desde el menú desaparece', async () => {
    const u = userEvent.setup();
    render(<Header />);
    expect(screen.queryByRole('dialog')).toBeNull();
    await u.click(await screen.findByText('@ana'));
    expect(screen.getByRole('dialog', { name: 'Menú de usuario' })).toBeTruthy();
    await u.click(screen.getByRole('button', { name: 'Cerrar menú' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('pulsar otra vez el perfil cierra el menú', async () => {
    const u = userEvent.setup();
    render(<Header />);
    const perfil = await screen.findByText('@ana');
    await u.click(perfil);
    expect(screen.getByRole('dialog')).toBeTruthy();
    await u.click(perfil);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});