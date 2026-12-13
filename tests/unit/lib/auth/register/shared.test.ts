import { describe, expect, it } from 'vitest';
import { esCorreoUll, leer, mensajeDeError, mensajeDeErrorLogin } from '@/lib/auth/registro/compartidas';

describe('esCorreoUll', () => {
  it('acepta los dominios de la ULL', () => {
    expect(esCorreoUll('alu0101234567@ull.edu.es')).toBe(true);
    expect(esCorreoUll('profe@ull.es')).toBe(true);
  });
  it('rechaza otros dominios', () => {
    expect(esCorreoUll('ana@gmail.com')).toBe(false);
  });
  it('rechaza dominios que solo se parecen', () => {
    expect(esCorreoUll('ana@evilull.es')).toBe(false);
    expect(esCorreoUll('ana@ull.es.evil.com')).toBe(false);
    expect(esCorreoUll('ana@xull.edu.es')).toBe(false);
  });
});

describe('leer', () => {
  it('devuelve el campo sin espacios y vacío si no existe', () => {
    const f = new FormData();
    f.set('email', '  ana@ull.es ');
    expect(leer(f, 'email')).toBe('ana@ull.es');
    expect(leer(f, 'otro')).toBe('');
  });
});

describe('mensajeDeError', () => {
  it('traduce los errores conocidos y usa uno genérico para el resto', () => {
    expect(mensajeDeError('over_email_send_rate_limit')).toMatch(/intentos/);
    expect(mensajeDeError('otp_expired')).toMatch(/caducado/);
    expect(mensajeDeError('same_password')).toMatch(/distinta/);
    expect(mensajeDeError('email_address_invalid')).toMatch(/correo/);
    expect(mensajeDeError('signup_disabled')).toMatch(/registros/);
    expect(mensajeDeError('unexpected_failure')).toMatch(/registro/);
    expect(mensajeDeError(undefined, 500)).toMatch(/registro/);
    expect(mensajeDeError(undefined, 502)).toMatch(/registro/);
    expect(mensajeDeError('weak_password', 422)).toMatch(/débil/); // el código conocido manda sobre el estado
    expect(mensajeDeError(undefined, 400)).toMatch(/No se pudo/);
    expect(mensajeDeError('algo_raro')).toMatch(/No se pudo/);
    expect(mensajeDeError(undefined)).toMatch(/No se pudo/);
  });
});

describe('mensajeDeErrorLogin', () => {
  it('no distingue entre correo y contraseña incorrectos', () => {
    expect(mensajeDeErrorLogin('invalid_credentials')).toBe('Correo o contraseña incorrectos.');
  });
  it('avisa si el correo no está confirmado', () => {
    expect(mensajeDeErrorLogin('email_not_confirmed')).toMatch(/confirma tu correo/);
  });
  it('para el resto reutiliza los mensajes generales', () => {
    expect(mensajeDeErrorLogin('over_request_rate_limit')).toMatch(/intentos/);
    expect(mensajeDeErrorLogin(undefined, 500)).toMatch(/iniciar sesión/);
    expect(mensajeDeErrorLogin('unexpected_failure')).toMatch(/iniciar sesión/);
    expect(mensajeDeErrorLogin('algo_raro')).toMatch(/No se pudo/);
  });
});
