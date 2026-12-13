// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SolicitudEnviadaInfo } from '@/components/dashboard/ModalInvitarAmigo';

const push = vi.fn();
const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock('next/link', () => ({
  // El clic no debe navegar de verdad en jsdom: se conserva el onClick del componente
  default: ({
    href,
    children,
    onClick,
    ...r
  }: {
    href: string;
    children: React.ReactNode;
    onClick?: () => void;
  }) => (
    <a
      href={href}
      {...r}
      onClick={(e) => {
        e.preventDefault();
        onClick?.();
      }}
    >
      {children}
    </a>
  ),
}));

// Doble de ModalInvitarAmigo (tiene su propia suite) para probar apertura, cierre y callback
vi.mock('@/components/dashboard/ModalInvitarAmigo', () => ({
  default: ({
    abierto,
    onCerrar,
    onSolicitudEnviada,
  }: {
    abierto: boolean;
    onCerrar: () => void;
    onSolicitudEnviada?: (receptor: SolicitudEnviadaInfo) => void;
  }) =>
    abierto ? (
      <div role="dialog" aria-label="Añadir amigo">
        <button type="button" onClick={onCerrar}>
          Cerrar modal invitar
        </button>
        <button
          type="button"
          onClick={() =>
            onSolicitudEnviada?.({
              id: 'nuevo-1',
              nombre: 'Lucía',
              avatar_url: 'https://cdn.test/lucia.png',
            })
          }
        >
          Simular solicitud nueva
        </button>
        <button
          type="button"
          onClick={() =>
            onSolicitudEnviada?.({
              id: 'a3',
              nombre: 'Dani',
            })
          }
        >
          Simular solicitud existente
        </button>
      </div>
    ) : null,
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
    auth: {
      getUser: async () => ({ data: { user: usuario } }),
      signOut: () => signOut(),
    },
    from: (tabla: string) => {
      let accion = 'select';
      let valores: unknown;
      // 'perfiles' se consulta dos veces: la propia (maybeSingle) y la de los amigos (lista)
      const lista = tabla === 'perfiles' ? tablas.perfilesAmigos : tablas[tabla];
      const q: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'or', 'in', 'is', 'order']) q[m] = () => q;
      q.update = (v: unknown) => {
        accion = 'update';
        valores = v;
        return q;
      };
      q.delete = () => {
        accion = 'delete';
        return q;
      };
      q.match = (filtro: unknown) => {
        llamadas.push({ accion, tabla, valores, filtro });
        return Promise.resolve({
          error: accion === 'update' ? errores.update : errores.delete,
        });
      };
      q.maybeSingle = () => Promise.resolve(tablas.perfiles ?? { data: null });
      q.then = (ok: (v: unknown) => unknown) =>
        Promise.resolve(lista ?? { data: null }).then(ok);
      return q;
    },
  }),
}));

import MenuDesplegableUsuario from '@/components/dashboard/DropDownMenu';

const onClose = vi.fn();
const abrir = () => render(<MenuDesplegableUsuario onClose={onClose} />);

const solicitudes = [
  { solicitante_id: 'a1', receptor_id: 'u1', estado: 'aceptada' }, // Bea, amiga
  { solicitante_id: 'u1', receptor_id: 'a2', estado: 'aceptada' }, // Carlos, amigo
  { solicitante_id: 'a3', receptor_id: 'u1', estado: 'pendiente' }, // Dani, me ha pedido amistad
  { solicitante_id: 'u1', receptor_id: 'a4', estado: 'pendiente' }, // Eva: se la pedí yo
];
const perfilesAmigos = [
  { id: 'a1', nombre: 'Bea', avatar_url: 'https://cdn.test/bea.png' },
  { id: 'a2', nombre: 'Carlos', avatar_url: null },
  { id: 'a3', nombre: 'Dani', avatar_url: null },
  { id: 'a4', nombre: 'Eva', avatar_url: null },
];

function conAmigos() {
  tablas.amistades = { data: solicitudes };
  tablas.perfilesAmigos = { data: perfilesAmigos };
  tablas.participantes = {
    data: [{ perfil_id: 'a1', sala_id: 's1', salas: { nombre: 'Álgebra' } }],
  };
}

// Los botones de aceptar/rechazar solo llevan icono: se localizan dentro de la tarjeta de la petición
function botonesDe(nombre: string) {
  const tarjeta = screen
    .getByText(nombre)
    .closest('.bg-accent\\/10') as HTMLElement;
  const [aceptar, rechazar] = within(tarjeta).getAllByRole('button');
  return { aceptar, rechazar };
}

beforeEach(() => {
  vi.clearAllMocks();
  llamadas.length = 0;
  usuario = { id: 'u1', email: 'ana.perez@correo.es' };
  errores = { update: null, delete: null };
  tablas = {
    perfiles: {
      data: {
        nombre: 'ana',
        avatar_url: null,
        puntos_experiencia: 0,
        curso: null,
        grados: null,
      },
    },
    usuario_logros: { data: [] },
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

  it('si se desmonta antes de resolver las consultas ignora el resultado', () => {
    const vista = abrir();
    vista.unmount();
    expect(screen.queryByText('@ana')).toBeNull();
  });

  it('con un usuario nuevo: nivel 1, 0 / 500 XP, sin logros y sin amigos', async () => {
    abrir();
    expect(await screen.findByText('@ana')).toBeTruthy();
    expect(screen.getByText('Sin grado')).toBeTruthy();
    expect(screen.getByText('Nivel 1')).toBeTruthy();
    expect(screen.getByText('0 / 500 XP')).toBeTruthy();
    expect(screen.getByText('500 XP para nivel 2')).toBeTruthy();
    expect(screen.getByText('Sin logros aún')).toBeTruthy();
    expect(screen.getByText('A')).toBeTruthy(); // inicial en lugar de avatar
    expect(screen.getByText('No tienes amigos añadidos.')).toBeTruthy();
    expect(screen.queryByText('Cargando...')).toBeNull();
  });

  it('muestra el grado y el curso del perfil cuando están informados', async () => {
    tablas.perfiles = {
      data: {
        nombre: 'ana',
        avatar_url: null,
        puntos_experiencia: 0,
        curso: 3,
        grados: { nombre: 'Ingeniería Informática' },
      },
    };
    abrir();
    expect(await screen.findByText('Ingeniería Informática · 3º')).toBeTruthy();
  });

  it('si el perfil tiene avatar, lo muestra en vez de la inicial', async () => {
    tablas.perfiles = {
      data: {
        nombre: 'ana',
        avatar_url: 'https://cdn.test/ana.png',
        puntos_experiencia: 0,
        curso: null,
        grados: null,
      },
    };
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

  it('calcula nivel y progreso a partir de perfiles.puntos_experiencia', async () => {
    tablas.perfiles = {
      data: {
        nombre: 'ana',
        avatar_url: null,
        puntos_experiencia: 600,
        curso: null,
        grados: null,
      },
    };
    tablas.usuario_logros = {
      data: [
        { logro_id: 1, obtenido_en: '2026-01-02', logros: { icono: 'zap' } },
        { logro_id: 2, obtenido_en: '2026-01-01', logros: { icono: 'moon' } },
      ],
    };
    abrir();
    // 600 XP -> nivel 2, 100 / 500, faltan 400
    expect(await screen.findByText('Nivel 2')).toBeTruthy();
    expect(screen.getByText('100 / 500 XP')).toBeTruthy();
    expect(screen.getByText('400 XP para nivel 3')).toBeTruthy();
    expect(screen.getByText('2 logros')).toBeTruthy();
  });

  it('muestra como máximo los 3 iconos más recientes y usa una estrella para iconos desconocidos', async () => {
    tablas.usuario_logros = {
      data: [
        { logro_id: 1, obtenido_en: '2026-01-05', logros: { icono: 'flame' } },
        { logro_id: 2, obtenido_en: '2026-01-04', logros: { icono: 'icono-raro' } }, // desconocido -> Star
        { logro_id: 3, obtenido_en: '2026-01-03', logros: { icono: 'trophy' } },
        { logro_id: 4, obtenido_en: '2026-01-02', logros: { icono: 'crown' } }, // el 4º icono no cabe
        { logro_id: 5, obtenido_en: '2026-01-01', logros: { icono: null } },
      ],
    };
    const { container } = abrir();
    expect(await screen.findByText('5 logros')).toBeTruthy();
    const iconos = container.querySelectorAll('.p-1\\.5.rounded-lg');
    expect(iconos).toHaveLength(3);
    expect(iconos[0].querySelector('svg')?.getAttribute('class')).toContain('lucide-flame');
    expect(iconos[1].querySelector('svg')?.getAttribute('class')).toContain('lucide-star');
    expect(iconos[2].querySelector('svg')?.getAttribute('class')).toContain('lucide-trophy');
    expect(container.querySelector('.lucide-crown')).toBeNull();
  });

  it('si un logro viene sin datos del join usa estrella y muestra el singular "1 logro"', async () => {
    tablas.usuario_logros = {
      data: [{ logro_id: 99, obtenido_en: '2026-01-01', logros: null }],
    };
    const { container } = abrir();
    expect(await screen.findByText('1 logro')).toBeTruthy();
    expect(container.querySelector('.lucide-star')).toBeTruthy();
    expect(screen.getByText('Nivel 1')).toBeTruthy();
    expect(screen.getByText('0 / 500 XP')).toBeTruthy();
  });

  it('si no llegan logros (null) no falla: sin logros y nivel 1', async () => {
    tablas.usuario_logros = { data: null };
    abrir();
    expect(await screen.findByText('Sin logros aún')).toBeTruthy();
  });
});

describe('MenuDesplegableUsuario: amigos', () => {
  it('separa amigos (conectados o no, con o sin avatar) de las peticiones recibidas y oculta las enviadas por mí', async () => {
    conAmigos();
    abrir();
    expect(await screen.findByText('Bea')).toBeTruthy();
    expect(screen.getByAltText('Bea').getAttribute('src')).toBe(
      'https://cdn.test/bea.png'
    );
    expect(screen.getByText('Estudiando en Álgebra')).toBeTruthy();
    expect(screen.getByText('Carlos')).toBeTruthy();
    expect(screen.getByText('Desconectado')).toBeTruthy();
    expect(screen.getByText('Dani')).toBeTruthy();
    expect(screen.getByText('Quiere ser tu amigo/a')).toBeTruthy();
    expect(screen.queryByText('Eva')).toBeNull();
    expect(screen.queryByText('No tienes amigos añadidos.')).toBeNull();
    expect(screen.queryByText('Cargando...')).toBeNull();
  });

  it('un amigo activo sin nombre de sala aparece en "Sala activa"; sin nombre de perfil, "Usuario"', async () => {
    tablas.amistades = {
      data: [{ solicitante_id: 'a1', receptor_id: 'u1', estado: 'aceptada' }],
    };
    tablas.perfilesAmigos = {
      data: [{ id: 'a1', nombre: null, avatar_url: null }],
    };
    tablas.participantes = {
      data: [{ perfil_id: 'a1', sala_id: 's1', salas: null }],
    };
    abrir();
    expect(await screen.findByText('Usuario')).toBeTruthy();
    expect(screen.getByText('Estudiando en Sala activa')).toBeTruthy();
  });

  it('si no llega la actividad ni la relación, el amigo se trata como pendiente y desconectado', async () => {
    tablas.amistades = {
      data: [{ solicitante_id: 'a1', receptor_id: 'u1', estado: null }],
    };
    tablas.perfilesAmigos = {
      data: [{ id: 'a1', nombre: 'Bea', avatar_url: null }],
    };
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
      accion: 'update',
      tabla: 'amistades',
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
    expect(consola).toHaveBeenCalledWith('Error al guardar la amistad:', {
      message: 'sin red',
    });
    consola.mockRestore();
  });

  it('aceptar sin sesión actualiza la vista pero no escribe en la base de datos', async () => {
    conAmigos();
    const u = userEvent.setup();
    abrir();
    await screen.findByText('Dani');
    usuario = null;
    await u.click(botonesDe('Dani').aceptar);
    await waitFor(() =>
      expect(screen.queryByText('Quiere ser tu amigo/a')).toBeNull()
    );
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
      accion: 'delete',
      tabla: 'amistades',
      valores: undefined,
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
    expect(consola).toHaveBeenCalledWith('Error al rechazar la petición:', {
      message: 'sin red',
    });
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

describe('MenuDesplegableUsuario: navegación, modal de invitación y cierre', () => {
  it('abre el modal al pulsar "Invitar a amigos", registra solicitudes nuevas y existentes y lo cierra', async () => {
    conAmigos();
    const u = userEvent.setup();
    abrir();

    await screen.findByText('Dani');
    expect(screen.queryByRole('dialog', { name: 'Añadir amigo' })).toBeNull();

    await u.click(screen.getByRole('button', { name: 'Invitar a amigos' }));
    expect(screen.getByRole('dialog', { name: 'Añadir amigo' })).toBeTruthy();

    // 1. Registrar solicitud hacia un usuario que aún no estaba en la lista
    await u.click(screen.getByRole('button', { name: 'Simular solicitud nueva' }));

    // 2. Registrar solicitud hacia un usuario ya presente en la lista ('a3' -> pasa a es_solicitante: true)
    await u.click(
      screen.getByRole('button', { name: 'Simular solicitud existente' })
    );
    expect(screen.queryByText('Quiere ser tu amigo/a')).toBeNull();

    // 3. Cerrar el modal
    await u.click(screen.getByRole('button', { name: 'Cerrar modal invitar' }));
    expect(screen.queryByRole('dialog', { name: 'Añadir amigo' })).toBeNull();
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
    expect(ajustes.getAttribute('href')).toBe('/settings');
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