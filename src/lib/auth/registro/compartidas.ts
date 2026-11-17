// src/lib/auth/registro/compartidas.ts
//
// Piezas comunes de las acciones del registro (pasos 1, 2 y 3).
// NO lleva 'use server': aquí hay funciones síncronas y tipos, y un fichero 'use server'
// solo puede exportar funciones asíncronas. Los componentes también importan el tipo de aquí.

// `aviso`: algo secundario que no salió bien pero no impide seguir (p. ej. la solicitud de profesor)
export type ResultadoAccion = { error?: string; ok?: boolean; aviso?: string };

// Dónde entra el usuario cuando termina el registro: la página principal
export const RUTA_PRINCIPAL = '/';

const DOMINIOS_PERMITIDOS = ['@ull.es', '@ull.edu.es'];

// Espera el correo ya en minúsculas
export function esCorreoUll(correo: string): boolean {
  return DOMINIOS_PERMITIDOS.some((dominio) => correo.endsWith(dominio));
}

export function leer(formData: FormData, campo: string): string {
  return String(formData.get(campo) ?? '').trim();
}

// Traduce los errores de Supabase Auth a mensajes para el usuario.
// A veces el código llega vacío (p. ej. «Error sending confirmation email», estado 500):
// por eso también se mira el estado HTTP.
export function mensajeDeError(code: string | undefined, status?: number): string {
  if (!code && status !== undefined && status >= 500) {
    return 'No hemos podido completar el registro. Inténtalo de nuevo en unos minutos.';
  }
  switch (code) {
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Demasiados intentos. Espera unos minutos y vuelve a probar.';
    case 'weak_password':
      return 'La contraseña es demasiado débil.';
    case 'otp_expired':
      return 'El código ha caducado. Pide uno nuevo.';
    case 'same_password':
      return 'La contraseña nueva tiene que ser distinta de la anterior.';
    case 'email_address_invalid':
      return 'Ese correo no parece válido.';
    case 'signup_disabled':
      return 'Ahora mismo no se admiten registros nuevos.';
    case 'unexpected_failure':
      // Fallo del servidor de Supabase: p. ej. no se pudo enviar el correo o falló el trigger de perfiles
      return 'No hemos podido completar el registro. Inténtalo de nuevo en unos minutos.';
    default:
      return 'No se pudo completar la operación. Inténtalo de nuevo.';
  }
}

// Errores del inicio de sesión. Mismo mensaje si falla el correo o la contraseña,
// para no revelar qué cuentas existen.
export function mensajeDeErrorLogin(code: string | undefined, status?: number): string {
  const falloDelServidor =
    code === 'unexpected_failure' || (!code && status !== undefined && status >= 500);
  if (falloDelServidor) return 'No hemos podido iniciar sesión. Inténtalo de nuevo en unos minutos.';
  if (code === 'invalid_credentials') return 'Correo o contraseña incorrectos.';
  if (code === 'email_not_confirmed') {
    return 'Primero confirma tu correo con el código que te enviamos.';
  }
  return mensajeDeError(code, status);
}