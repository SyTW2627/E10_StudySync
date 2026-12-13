// src/lib/auth/recuperar-actions.ts
//
// Recuperar la contraseña en tres pasos (componente RecoverPassword):
//   1. solicitarRecuperacion         -> Supabase envía un código al correo
//   2. verificarCodigoRecuperacion   -> comprueba el código y abre una sesión temporal
//   3. cambiarContrasena             -> con esa sesión, guarda la contraseña nueva y entra
// Resend solo entrega el correo; el código lo genera y lo comprueba Supabase Auth.
'use server';

import { redirect } from 'next/navigation';

import { createClient } from '@/lib/supabase/server';
import { validarNuevaContrasena } from '@/lib/auth/registro/validaciones';
import {
  RUTA_PRINCIPAL,
  esCorreoUll,
  leer,
  mensajeDeError,
  type ResultadoAccion,
} from '../registro/compartidas';

// Paso 1. También sirve para reenviar el código. Campo del formulario: email.
// Si el correo no tiene cuenta, Supabase responde igual de bien y no envía nada:
// así no se puede averiguar qué correos están registrados.
export async function solicitarRecuperacion(formData: FormData): Promise<ResultadoAccion> {
  const email = leer(formData, 'email').toLowerCase();
  if (!esCorreoUll(email)) return { error: 'Usa tu correo de la ULL.' };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email);

  if (error) {
    console.error('[solicitarRecuperacion] falló:', error.code, error.status, error.message);
    return { error: mensajeDeError(error.code, error.status) };
  }
  return { ok: true };
}

// Paso 2. verifyOtp con tipo 'recovery' comprueba el código y abre una sesión, que es la
// que permite cambiar la contraseña en el paso 3. Campos del formulario: email, token.
export async function verificarCodigoRecuperacion(formData: FormData): Promise<ResultadoAccion> {
  const email = leer(formData, 'email').toLowerCase();
  const token = leer(formData, 'token');

  if (!/^\d{6,10}$/.test(token)) return { error: 'El código solo lleva números.' };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'recovery' });

  if (error) return { error: 'Código incorrecto o caducado. Pide uno nuevo.' };
  return { ok: true };
}

// Paso 3. Guarda la contraseña nueva y entra en la aplicación.
// Se separa del paso 2 para que, si la contraseña no vale, se pueda corregir sin gastar
// otro código (cada código sirve una sola vez). Campos del formulario: password, confirmacion.
export async function cambiarContrasena(formData: FormData): Promise<ResultadoAccion> {
  const password = String(formData.get('password') ?? '');
  const confirmacion = String(formData.get('confirmacion') ?? '');

  const problema = validarNuevaContrasena(password, confirmacion);
  if (problema) return { error: problema };

  const supabase = await createClient();

  // La sesión del paso 2: sin ella no se puede cambiar nada
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) {
    return { error: 'La verificación ha caducado. Pide un código nuevo.' };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    console.error('[cambiarContrasena] falló:', error.code, error.status, error.message);
    return { error: mensajeDeError(error.code, error.status) };
  }

  redirect(RUTA_PRINCIPAL);
}