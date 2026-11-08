// src/proxy.ts  (en Next 16 se llama proxy; antes middleware.ts)
//
// Se ejecuta en cada petición ANTES de renderizar la página. Hace tres cosas:
//   1. Refresca el JWT de sesión si está a punto de caducar y reescribe las cookies.
//   2. Comprueba el JWT (getClaims verifica la firma, no se fía de la cookie sin más).
//   3. Redirige según el estado de la sesión:
//        sin sesión + ruta privada  -> /login
//        con sesión + /login        -> / (la página principal)
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

// Lo único que se puede ver sin sesión. Todo lo demás (/, /logros, /profile...) es privado.
const RUTAS_PUBLICAS = ['/login'];

// Pantallas de acceso: con sesión iniciada no tiene sentido verlas
const RUTAS_DE_ACCESO = ['/login'];

const RUTA_LOGIN = '/login';
const RUTA_TRAS_LOGIN = '/';

function coincide(rutas: string[], pathname: string): boolean {
  return rutas.some((ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`));
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          // Las cookies nuevas (JWT refrescado) tienen que llegar tanto a la
          // petición actual como al navegador
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // IMPORTANTE: no poner código entre createServerClient y getClaims.
  // getClaims comprueba la firma del JWT; getSession solo lee la cookie y se puede falsificar.
  const { data } = await supabase.auth.getClaims();
  const haySesion = Boolean(data?.claims);
  const { pathname } = request.nextUrl;

  // La API contesta con su propio 401 en lugar de redirigir a una pantalla
  if (pathname.startsWith('/api/')) return response;

  let destino: string | null = null;
  if (!haySesion && !coincide(RUTAS_PUBLICAS, pathname)) destino = RUTA_LOGIN;
  if (haySesion && coincide(RUTAS_DE_ACCESO, pathname)) destino = RUTA_TRAS_LOGIN;

  // Solo se redirige en navegaciones (GET y HEAD). Las Server Actions y los formularios
  // llegan como POST a la propia página, y redirigirlos los rompe: por ejemplo, el paso 3
  // del registro se envía a /login cuando la sesión ya está iniciada. Cada acción
  // comprueba por sí misma que hay sesión, y el RLS protege los datos igualmente.
  const esNavegacion = request.method === 'GET' || request.method === 'HEAD';

  if (destino && esNavegacion) {
    const url = request.nextUrl.clone();
    url.pathname = destino;
    url.search = '';
    const redireccion = NextResponse.redirect(url);
    // Si se refrescó el JWT, conservar las cookies nuevas en la redirección
    response.cookies.getAll().forEach((cookie) => redireccion.cookies.set(cookie));
    return redireccion;
  }

  return response;
}

export const config = {
  matcher: [
    // Todas las rutas menos los ficheros estáticos de Next y las imágenes
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};