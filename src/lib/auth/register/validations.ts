// src/lib/auth/validaciones.ts
// Validaciones puras del registro. Van fuera de actions.ts porque un fichero 'use server'
// solo puede exportar funciones asíncronas, y así se pueden probar sin Supabase.

export const LONGITUD_MINIMA_CONTRASENA = 8;

// Contraseña nueva al recuperar el acceso: longitud mínima y que coincida con su repetición
export function validarNuevaContrasena(password: string, confirmacion: string): string | null {
  if (password.length < LONGITUD_MINIMA_CONTRASENA) {
    return `La contraseña debe tener al menos ${LONGITUD_MINIMA_CONTRASENA} caracteres.`;
  }
  if (password !== confirmacion) return 'Las contraseñas no coinciden.';
  return null;
}