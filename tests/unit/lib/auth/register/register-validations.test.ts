import { describe, expect, it } from 'vitest';
import { erroresRegistro } from '@/lib/auth/registro/registro-validaciones';

// La lógica ORIGINAL del useEffect, tal cual estaba, como referencia
function conElEfectoOriginal(nombre: string, correo: string, password: string) {
  const nuevosErrores = { nombre: '', correo: '', password: '' };
  if (nombre && nombre.length < 3) nuevosErrores.nombre = 'El nombre debe tener al menos 3 caracteres';
  if (correo && !correo.includes('@')) nuevosErrores.correo = 'Introduce un correo válido';
  if (password && password.length < 8) nuevosErrores.password = 'La contraseña debe tener mínimo 8 caracteres';
  return nuevosErrores;
}

describe('erroresRegistro', () => {
  it('da EXACTAMENTE lo mismo que el useEffect original en todas las combinaciones', () => {
    const nombres = ['', 'a', 'ab', 'abc', 'Ana López'];
    const correos = ['', 'ana', 'ana@ull.es', 'x@gmail.com'];
    const passwords = ['', '1', '1234567', '12345678', 'una contraseña larga'];
    let combinaciones = 0;
    for (const nombre of nombres)
      for (const correo of correos)
        for (const password of passwords) {
          expect(erroresRegistro({ nombre, correo, password })).toEqual(conElEfectoOriginal(nombre, correo, password));
          combinaciones++;
        }
    expect(combinaciones).toBe(5 * 4 * 5);
  });
  it('con todo vacío no hay errores', () => {
    expect(erroresRegistro({ nombre: '', correo: '', password: '' })).toEqual({ nombre: '', correo: '', password: '' });
  });
});
