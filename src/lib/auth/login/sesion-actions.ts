// src/lib/auth/sesion-actions.ts
//
// Inicio y cierre de sesión (LoginForm y el menú de usuario).
'use server';

import { redirect } from 'next/navigation';

import { createClient } from '@/lib/supabase/server';
import {
  RUTA_PRINCIPAL,
  leer,
  mensajeDeErrorLogin,
  type ResultadoAccion,
} from '../registro/compartidas';

const RUTA_LOGIN = '/login';

// Supabase comprueba el correo y la contraseña y emite el JWT, que queda en las cookies.
// Si es correcto redirige a la página principal. Campos del formulario: email, password.
export async function iniciarSesion(formData: FormData): Promise<ResultadoAccion> {
  const email = leer(formData, 'email').toLowerCase();
  const password = String(formData.get('password') ?? '');

  if (!email || !password) return { error: 'Escribe tu correo y tu contraseña.' };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    if (error.code !== 'invalid_credentials' && error.code !== 'email_not_confirmed') {
      // Causa real en la terminal del servidor; el usuario ve un mensaje general
      console.error('[iniciarSesion] falló:', error.code, error.status, error.message);
    }
    return { error: mensajeDeErrorLogin(error.code, error.status) };
  }

  redirect(RUTA_PRINCIPAL);
}

// Invalida la sesión y borra las cookies
export async function cerrarSesion(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(RUTA_LOGIN);
}