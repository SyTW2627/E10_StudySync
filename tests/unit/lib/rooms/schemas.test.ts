import { describe, expect, it } from 'vitest';
import { crearSalaSchema, leerFormularioCrearSala, validarFormularioSala } from '@/lib/salas/schemas';

const buena = { asignaturaId: 3, nombre: 'Álgebra', tipo: 'publica', limiteUsuarios: 10 };
const mensaje = (entrada: unknown) => {
  const r = crearSalaSchema.safeParse(entrada);
  return r.success ? null : r.error.issues[0].message;
};
const formulario = (campos: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
};

describe('crearSalaSchema', () => {
  it('acepta una sala pública correcta', () => expect(mensaje(buena)).toBeNull());
  it('acepta una privada con contraseña', () => {
    expect(mensaje({ ...buena, tipo: 'privada', password: 'clave1234' })).toBeNull();
  });
  it('recorta los espacios del nombre', () => {
    expect(crearSalaSchema.parse({ ...buena, nombre: '  Álgebra  ' }).nombre).toBe('Álgebra');
  });
  it('rechaza nombres cortos y largos', () => {
    expect(mensaje({ ...buena, nombre: 'ab' })).toMatch(/al menos 3/);
    expect(mensaje({ ...buena, nombre: 'x'.repeat(61) })).toMatch(/60/);
  });
  it('rechaza una descripción de más de 300 caracteres', () => {
    expect(mensaje({ ...buena, descripcion: 'd'.repeat(301) })).toMatch(/300/);
  });
  it('exige una asignatura', () => expect(mensaje({ ...buena, asignaturaId: 0 })).toMatch(/asignatura/));
  it('limita los participantes de 2 a 50', () => {
    expect(mensaje({ ...buena, limiteUsuarios: 1 })).toMatch(/Mínimo 2/);
    expect(mensaje({ ...buena, limiteUsuarios: 51 })).toMatch(/Máximo 50/);
  });
  it('una sala privada exige contraseña de 4 a 64 caracteres', () => {
    expect(mensaje({ ...buena, tipo: 'privada' })).toMatch(/contraseña/);
    expect(mensaje({ ...buena, tipo: 'privada', password: 'abc' })).toMatch(/contraseña/);
    expect(mensaje({ ...buena, tipo: 'privada', password: 'x'.repeat(65) })).toMatch(/contraseña/);
  });
  it('una pública no necesita contraseña', () => expect(mensaje({ ...buena, tipo: 'publica' })).toBeNull());
  it('rechaza un tipo desconocido', () => expect(mensaje({ ...buena, tipo: 'secreta' })).toMatch(/pública o privada/));
  it('indica el campo de la contraseña en el error', () => {
    const r = crearSalaSchema.safeParse({ ...buena, tipo: 'privada' });
    expect(r.success ? null : r.error.issues[0].path).toEqual(['password']);
  });
});

describe('leerFormularioCrearSala', () => {
  it('convierte los números y deja vacíos los opcionales', () => {
    const d = leerFormularioCrearSala(formulario({ asignaturaId: '7', nombre: 'Sala', limiteUsuarios: '10', descripcion: '  ', password: '' }));
    expect(d).toMatchObject({ asignaturaId: 7, limiteUsuarios: 10, descripcion: undefined, password: undefined });
  });
  it('un número vacío o con letras da 0 y el esquema lo rechaza con su mensaje', () => {
    const d = leerFormularioCrearSala(formulario({ asignaturaId: 'abc', nombre: 'Sala', limiteUsuarios: '' }));
    expect(d).toMatchObject({ asignaturaId: 0, limiteUsuarios: 0 });
    expect(mensaje(d)).toMatch(/asignatura/);
  });
  it('por defecto la sala es pública', () => {
    expect(leerFormularioCrearSala(formulario({ nombre: 'Sala' }))).toMatchObject({ tipo: 'publica' });
  });
});

describe('validarFormularioSala (lo que usa el formulario)', () => {
  const valores = { asignaturaId: '3', nombre: 'Álgebra', descripcion: '', tipo: 'publica', password: '', limiteUsuarios: '10', minutosEstudio: '25', minutosDescansoCorto: '5', minutosDescansoLargo: '15' };

  it('acepta unos valores correctos', () => expect(validarFormularioSala(valores)).toEqual({ ok: true }));
  it('con el formulario vacío da un error por campo, en español', () => {
    const r = validarFormularioSala({ ...valores, asignaturaId: '', nombre: '', limiteUsuarios: '' });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errores.asignaturaId).toMatch(/asignatura/);
      expect(r.errores.nombre).toMatch(/al menos 3/);
      expect(r.errores.limiteUsuarios).toMatch(/Mínimo 2/);
      expect(r.errores.password).toBeUndefined(); // es pública: no hace falta
    }
  });
  it('una privada sin contraseña da el error en el campo password', () => {
    const r = validarFormularioSala({ ...valores, tipo: 'privada' });
    expect(!r.ok && r.errores.password).toMatch(/contraseña/);
  });
  it('solo devuelve el primer error de cada campo', () => {
    const r = validarFormularioSala({ ...valores, nombre: '' });
    expect(!r.ok && typeof r.errores.nombre).toBe('string');
  });
  it('da el mismo resultado que la Server Action para los mismos datos', () => {
    const f = new FormData();
    for (const [k, v] of Object.entries({ ...valores, nombre: 'ab' })) f.set(k, v);
    const enServidor = crearSalaSchema.safeParse(leerFormularioCrearSala(f));
    const enFormulario = validarFormularioSala({ ...valores, nombre: 'ab' });
    expect(enServidor.success).toBe(false);
    expect(enFormulario.ok).toBe(false);
    expect(!enFormulario.ok && enFormulario.errores.nombre).toBe(!enServidor.success ? enServidor.error.issues[0].message : '');
  });
});
