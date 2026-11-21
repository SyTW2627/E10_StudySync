import { beforeEach, describe, expect, it, vi } from 'vitest';

type Cookie = { name: string; value: string; options?: object };

// Respuestas falsas de next/server: guardan las cookies que se les escriben
const { next, redirect, createServerClient, getClaims } = vi.hoisted(() => {
  const respuesta = (extra: object = {}) => {
    const guardadas = new Map<string, { name: string; value: string; options?: object }>();
    return {
      ...extra,
      cookies: {
        set: vi.fn((a: string | { name: string; value: string }, v?: string, o?: object) => {
          if (typeof a === 'string') guardadas.set(a, { name: a, value: v as string, options: o });
          else guardadas.set(a.name, { ...a });
        }),
        getAll: vi.fn(() => [...guardadas.values()]),
      },
    };
  };
  return {
    next: vi.fn(() => respuesta({ tipo: 'next' })),
    redirect: vi.fn((url: unknown) => respuesta({ tipo: 'redirect', url })),
    createServerClient: vi.fn(),
    getClaims: vi.fn(),
  };
});
vi.mock('next/server', () => ({ NextResponse: { next, redirect } }));
vi.mock('@supabase/ssr', () => ({ createServerClient }));

import { config, proxy } from '@/proxy';

// Petición falsa: nextUrl.clone() devuelve un objeto nuevo (como URL de Next)
function peticion(pathname: string, method = 'GET', cookies: Cookie[] = []) {
  return {
    method,
    nextUrl: {
      pathname,
      search: '?x=1',
      clone() {
        return { pathname: this.pathname, search: this.search };
      },
    },
    cookies: { getAll: vi.fn(() => cookies), set: vi.fn() },
  };
}
const llamar = (p: ReturnType<typeof peticion>) => proxy(p as never) as Promise<any>;
const conSesion = () => getClaims.mockResolvedValue({ data: { claims: { sub: 'u1' } } });
const sinSesion = () => getClaims.mockResolvedValue({ data: null });

beforeEach(() => {
  vi.clearAllMocks();
  createServerClient.mockReturnValue({ auth: { getClaims } });
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://demo.supabase.co');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'clave-publica');
});

describe('proxy: redirecciones según la sesión', () => {
  it('sin sesión y en una ruta privada redirige a /login y limpia la query', async () => {
    sinSesion();
    const r = await llamar(peticion('/logros'));
    expect(r.tipo).toBe('redirect');
    expect(redirect).toHaveBeenCalledWith({ pathname: '/login', search: '' });
  });
  it('sin sesión en la raíz también redirige a /login', async () => {
    sinSesion();
    await llamar(peticion('/'));
    expect(redirect).toHaveBeenCalledWith({ pathname: '/login', search: '' });
  });
  it('sin sesión, /login y sus subrutas son públicas: no redirige', async () => {
    sinSesion();
    expect((await llamar(peticion('/login'))).tipo).toBe('next');
    expect((await llamar(peticion('/login/recuperar'))).tipo).toBe('next');
    expect(redirect).not.toHaveBeenCalled();
  });
  it('una ruta que solo empieza igual que /login (/loginx) sigue siendo privada', async () => {
    sinSesion();
    await llamar(peticion('/loginx'));
    expect(redirect).toHaveBeenCalledWith({ pathname: '/login', search: '' });
  });
  it('con sesión en /login (o subrutas) redirige a la página principal', async () => {
    conSesion();
    await llamar(peticion('/login'));
    expect(redirect).toHaveBeenLastCalledWith({ pathname: '/', search: '' });
    await llamar(peticion('/login/recuperar'));
    expect(redirect).toHaveBeenLastCalledWith({ pathname: '/', search: '' });
    expect(redirect).toHaveBeenCalledTimes(2);
  });
  it('con sesión en una ruta privada deja pasar', async () => {
    conSesion();
    const r = await llamar(peticion('/profile'));
    expect(r.tipo).toBe('next');
    expect(redirect).not.toHaveBeenCalled();
  });
  it('HEAD también se trata como navegación', async () => {
    sinSesion();
    await llamar(peticion('/profile', 'HEAD'));
    expect(redirect).toHaveBeenCalledWith({ pathname: '/login', search: '' });
  });
  it('las Server Actions (POST) nunca se redirigen, con o sin sesión', async () => {
    sinSesion();
    expect((await llamar(peticion('/profile', 'POST'))).tipo).toBe('next');
    conSesion();
    expect((await llamar(peticion('/login', 'POST'))).tipo).toBe('next');
    expect(redirect).not.toHaveBeenCalled();
  });
  it('las rutas /api/ no se redirigen (contestan con su propio 401)', async () => {
    sinSesion();
    const r = await llamar(peticion('/api/datos'));
    expect(r.tipo).toBe('next');
    expect(redirect).not.toHaveBeenCalled();
  });
  it('si getClaims no devuelve datos se considera que no hay sesión', async () => {
    getClaims.mockResolvedValue({ data: { claims: null } });
    await llamar(peticion('/profile'));
    expect(redirect).toHaveBeenCalledWith({ pathname: '/login', search: '' });
  });
});

describe('proxy: cliente de Supabase y cookies', () => {
  it('crea el cliente con la URL y la clave del entorno', async () => {
    sinSesion();
    await llamar(peticion('/login'));
    expect(createServerClient).toHaveBeenCalledWith(
      'https://demo.supabase.co',
      'clave-publica',
      expect.objectContaining({ cookies: expect.any(Object) }),
    );
  });
  it('getAll lee las cookies de la petición', async () => {
    sinSesion();
    const cookies = [{ name: 'sb', value: '1' }];
    await llamar(peticion('/login', 'GET', cookies));
    expect(createServerClient.mock.calls[0][2].cookies.getAll()).toBe(cookies);
  });
  it('setAll copia el JWT refrescado a la petición y a la respuesta', async () => {
    getClaims.mockImplementation(async () => {
      createServerClient.mock.calls[0][2].cookies.setAll([
        { name: 'sb', value: 'nuevo', options: { path: '/' } },
      ]);
      return { data: { claims: { sub: 'u1' } } };
    });
    const req = peticion('/profile');
    const r = await llamar(req);
    expect(req.cookies.set).toHaveBeenCalledWith('sb', 'nuevo');
    expect(next).toHaveBeenCalledTimes(2); // la inicial y la recreada tras refrescar
    expect(r.cookies.set).toHaveBeenCalledWith('sb', 'nuevo', { path: '/' });
  });
  it('si se refrescó el JWT, la redirección conserva las cookies nuevas', async () => {
    getClaims.mockImplementation(async () => {
      createServerClient.mock.calls[0][2].cookies.setAll([{ name: 'sb', value: 'nuevo' }]);
      return { data: null };
    });
    const r = await llamar(peticion('/profile'));
    expect(r.tipo).toBe('redirect');
    expect(r.cookies.set).toHaveBeenCalledWith({ name: 'sb', value: 'nuevo', options: undefined });
  });
});

describe('proxy: config', () => {
  it('el matcher excluye los estáticos de Next y las imágenes', () => {
    const regex = new RegExp(`^${config.matcher[0]}$`);
    expect(regex.test('/')).toBe(true);
    expect(regex.test('/logros')).toBe(true);
    expect(regex.test('/_next/static/app.js')).toBe(false);
    expect(regex.test('/_next/image')).toBe(false);
    expect(regex.test('/favicon.ico')).toBe(false);
    expect(regex.test('/logo.png')).toBe(false);
  });
});
