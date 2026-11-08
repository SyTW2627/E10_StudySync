// src/lib/auth/registro/paso-1-actions.ts
//
// PASO 1 del registro (RegisterStep1): crear la cuenta.
// Resend solo entrega el correo; el código lo genera y lo comprueba Supabase Auth.
'use server';

import { createClient } from '@/lib/supabase/server';
import { esCorreoUll, leer, mensajeDeError, type ResultadoAccion } from './compartidas';

// signUp crea el usuario SIN confirmar y Supabase envía el código por correo (vía Resend).
// Campos del formulario: nombre, email, password.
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
    // 'nombre' llega al trigger crear_perfil por raw_user_meta_data
    options: { data: { nombre } },
  });

  if (error) {
    console.error('[registrar] signUp falló:', error.code, error.status, error.message);
    return { error: mensajeDeError(error.code) };
  }

  // Si el correo ya estaba registrado y confirmado, Supabase responde igual de bien
  // pero no envía nada (para no revelar qué correos existen).
  return { ok: true };
}