// src/lib/auth/registro/paso-2-actions.ts
//
// PASO 2 del registro (RegisterStep2): verificar el código que llegó por correo.
'use server';

import { createClient } from '@/lib/supabase/server';
import { esCorreoUll, leer, mensajeDeError, type ResultadoAccion } from './compartidas';

// verifyOtp comprueba el código y abre la sesión (JWT en cookies).
// NO redirige: el componente pasa al paso 3.
// Campos del formulario: email, token.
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

  return { ok: true };
}

// Reenvía el código del registro. Campo del formulario: email.
export async function reenviarCodigo(formData: FormData): Promise<ResultadoAccion> {
  const email = leer(formData, 'email').toLowerCase();
  if (!esCorreoUll(email)) return { error: 'Usa tu correo de la ULL.' };

  const supabase = await createClient();
  const { error } = await supabase.auth.resend({ type: 'signup', email });

  if (error) return { error: mensajeDeError(error.code) };
  return { ok: true };
}