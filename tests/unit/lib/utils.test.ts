import { describe, expect, it } from 'vitest';

import { cn } from '@/lib/utils';

describe('cn', () => {
  it('une las clases con un espacio', () => {
    expect(cn('a', 'b', 'c')).toBe('a b c');
  });
  it('ignora los valores falsos (undefined, null, false y cadena vacía)', () => {
    expect(cn('a', undefined, null, false, '', 'b')).toBe('a b');
  });
  it('sin clases devuelve una cadena vacía', () => {
    expect(cn()).toBe('');
  });
  it('permite clases condicionales', () => {
    const activo = false;
    expect(cn('base', activo && 'activo')).toBe('base');
    expect(cn('base', !activo && 'inactivo')).toBe('base inactivo');
  });
});
