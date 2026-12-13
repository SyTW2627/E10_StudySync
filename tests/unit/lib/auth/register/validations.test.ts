import { describe, expect, it } from 'vitest';
import { validarNuevaContrasena } from '@/lib/auth/registro/validaciones';

describe('validarNuevaContrasena', () => {
  it('acepta una contraseña de 8 o más caracteres que coincide', () => {
    expect(validarNuevaContrasena('12345678', '12345678')).toBeNull();
  });
  it('rechaza las demasiado cortas', () => {
    expect(validarNuevaContrasena('1234567', '1234567')).toMatch(/8 caracteres/);
  });
  it('rechaza las que no coinciden con su repetición', () => {
    expect(validarNuevaContrasena('12345678', '87654321')).toMatch(/no coinciden/);
  });
  it('comprueba primero la longitud', () => {
    expect(validarNuevaContrasena('abc', 'xyz')).toMatch(/8 caracteres/);
  });
});
