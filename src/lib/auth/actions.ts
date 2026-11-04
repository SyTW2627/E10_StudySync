// src/lib/auth/actions.ts
//
// Server Actions del registro con código de un solo uso (SCRUM-23 y SCRUM-24).
// Resend solo entrega el correo; el código lo genera y lo comprueba Supabase Auth.

// Ejemplo de uso en un componente de cliente (React 19):
//   const [estado, accion, pendiente] = useActionState<ResultadoAccion, FormData>(
//     (_anterior, formData) => registrar(formData),
//     {},
//   );
//   <form action={accion}> ... <button disabled={pendiente}>Registrar</button></form>
// Los campos del formulario deben llamarse: nombre, email, password, token.

/*
// src/app/test-otp/page.tsx
//
// PÁGINA TEMPORAL solo para probar las Server Actions. BORRAR antes del PR.
'use client';

import { useActionState } from 'react';

import {
  registrar,
  reenviarCodigo,
  verificarCodigo,
  type ResultadoAccion,
} from '@/lib/auth/actions';

const inicial: ResultadoAccion = {};

export default function TestOtp() {
  const [reg, regAction, regPendiente] = useActionState<ResultadoAccion, FormData>(
    (_estado, formData) => registrar(formData),
    inicial,
  );
  const [ver, verAction, verPendiente] = useActionState<ResultadoAccion, FormData>(
    (_estado, formData) => verificarCodigo(formData),
    inicial,
  );
  const [reenv, reenvAction, reenvPendiente] = useActionState<ResultadoAccion, FormData>(
    (_estado, formData) => reenviarCodigo(formData),
    inicial,
  );

  return (
    <main className="mx-auto max-w-md space-y-8 p-8">
      <form action={regAction} className="space-y-2">
        <h2 className="font-semibold">1. Registro</h2>
        <input name="nombre" placeholder="Nombre" className="w-full border p-2" />
        <input name="email" placeholder="correo@ull.es" className="w-full border p-2" />
        <input
          name="password"
          type="password"
          placeholder="Contraseña (8+)"
          className="w-full border p-2"
        />
        <button disabled={regPendiente} className="border px-3 py-1">
          Registrar
        </button>
        <p>{reg.error ?? (reg.ok ? 'Código enviado. Mira tu correo.' : '')}</p>
      </form>

      <form action={verAction} className="space-y-2">
        <h2 className="font-semibold">2. Verificar código</h2>
        <input name="email" placeholder="correo@ull.es" className="w-full border p-2" />
        <input name="token" placeholder="Código" className="w-full border p-2" />
        <button disabled={verPendiente} className="border px-3 py-1">
          Verificar
        </button>
        <p>{ver.error ?? ''}</p>
      </form>

      <form action={reenvAction} className="space-y-2">
        <h2 className="font-semibold">3. Reenviar código</h2>
        <input name="email" placeholder="correo@ull.es" className="w-full border p-2" />
        <button disabled={reenvPendiente} className="border px-3 py-1">
          Reenviar
        </button>
        <p>{reenv.error ?? (reenv.ok ? 'Código reenviado.' : '')}</p>
      </form>
    </main>
  );
}
*/

'use server';

import { redirect } from 'next/navigation';

import { createClient } from '@/lib/supabase/server';

export type ResultadoAccion = { error?: string; ok?: boolean };

// A dónde va el usuario tras verificar el código.
// Cuando exista la selección de grado y curso (SCRUM-30), cambiar aquí.
const RUTA_TRAS_VERIFICAR = '/dashboard';

const DOMINIOS_PERMITIDOS = ['@ull.es', '@ull.edu.es'];

function esCorreoUll(correo: string): boolean {
  return DOMINIOS_PERMITIDOS.some((dominio) => correo.endsWith(dominio));
}

function leer(formData: FormData, campo: string): string {
  return String(formData.get(campo) ?? '').trim();
}

// Traduce los errores de Supabase Auth a mensajes para el usuario
function mensajeDeError(code: string | undefined): string {
  switch (code) {
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Demasiados intentos. Espera unos minutos y vuelve a probar.';
    case 'weak_password':
      return 'La contraseña es demasiado débil.';
    case 'otp_expired':
      return 'El código ha caducado. Pide uno nuevo.';
    default:
      return 'No se pudo completar la operación. Inténtalo de nuevo.';
  }
}

// 1. Registro: crea el usuario y Supabase envía el código por correo (vía Resend)
export async function registrar(formData: FormData): Promise<ResultadoAccion> {
  const nombre = leer(formData, 'nombre');
  const email = leer(formData, 'email').toLowerCase();
  const password = String(formData.get('password') ?? '');

  if (nombre.length < 2) return { error: 'Escribe tu nombre.' };
  if (!esCorreoUll(email)) return { error: 'Usa tu correo de la ULL.' };
  if (password.length < 8) {
    return { error: 'La contraseña debe tener al menos 8 caracteres.' };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    // 'nombre' llega al trigger crear_perfil (SCRUM-19) por raw_user_meta_data
    options: { data: { nombre } },
  });

  if (error) return { error: mensajeDeError(error.code) };


  return { ok: true };
}

// 2. Verificación: comprueba el código y abre la sesión
export async function verificarCodigo(formData: FormData): Promise<ResultadoAccion> {
  const email = leer(formData, 'email').toLowerCase();
  const token = leer(formData, 'token');

  // La longitud del código es configurable en Supabase (normalmente 6 cifras)
  if (!/^\d{6,10}$/.test(token)) {
    return { error: 'El código solo lleva números.' };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'signup' });

  if (error) {
    return { error: 'Código incorrecto o caducado. Pide uno nuevo.' };
  }

  redirect(RUTA_TRAS_VERIFICAR);
}

// 3. Reenviar el código
export async function reenviarCodigo(formData: FormData): Promise<ResultadoAccion> {
  const email = leer(formData, 'email').toLowerCase();
  if (!esCorreoUll(email)) return { error: 'Usa tu correo de la ULL.' };

  const supabase = await createClient();
  const { error } = await supabase.auth.resend({ type: 'signup', email });

  if (error) return { error: mensajeDeError(error.code) };
  return { ok: true };
}