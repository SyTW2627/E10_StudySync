import { describe, expect, it } from 'vitest';
import {
  LIMITES_SALA,
  crearSalaSchema,
  editarSalaSchema,
  leerFormularioCrearSala,
  leerFormularioEditarSala,
  salaIdSchema,
  validarEdicionSala,
  validarFormularioSala,
} from '@/lib/salas/schemas-create-delete';

const UUID = '123e4567-e89b-12d3-a456-426614174000';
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
const valoresCrear = {
  asignaturaId: '3',
  nombre: 'Álgebra',
  descripcion: '',
  tipo: 'publica',
  password: '',
  limiteUsuarios: '10',
};
const valoresEdicion = { nombre: 'Álgebra', descripcion: '', limiteUsuarios: '10' };

describe('LIMITES_SALA', () => {
  it('expone los límites de la función crear_sala', () => {
    expect(LIMITES_SALA).toEqual({
      nombre: { min: 3, max: 60 },
      descripcionMax: 300,
      participantes: { min: 2, max: 50 },
      password: { min: 4, max: 64 },
    });
  });
});

describe('crearSalaSchema', () => {
  it('acepta una sala pública correcta', () => expect(mensaje(buena)).toBeNull());

  it('acepta una privada con contraseña y rechaza una privada sin ella o fuera de rango', () => {
    expect(mensaje({ ...buena, tipo: 'privada', password: 'clave1234' })).toBeNull();
    expect(mensaje({ ...buena, tipo: 'privada' })).toMatch(/necesitan una contraseña de 4 a 64/);
    expect(mensaje({ ...buena, tipo: 'privada', password: 'abc' })).toMatch(/contraseña/);
    expect(mensaje({ ...buena, tipo: 'privada', password: 'a'.repeat(65) })).toMatch(/contraseña/);
    expect(mensaje({ ...buena, tipo: 'privada', password: 'abcd' })).toBeNull();
    expect(mensaje({ ...buena, tipo: 'privada', password: 'a'.repeat(64) })).toBeNull();
  });

  it('el error de contraseña apunta al campo password', () => {
    const r = crearSalaSchema.safeParse({ ...buena, tipo: 'privada' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].path).toEqual(['password']);
  });

  it('una sala pública no exige contraseña', () => {
    expect(mensaje({ ...buena, tipo: 'publica', password: undefined })).toBeNull();
  });

  it('valida la asignatura, el tipo y el límite con mensajes en español', () => {
    expect(mensaje({ ...buena, asignaturaId: 0 })).toBe('Elige una asignatura.');
    expect(mensaje({ ...buena, asignaturaId: 1.5 })).not.toBeNull();
    expect(mensaje({ ...buena, tipo: 'otra' })).toBe('Elige si la sala es pública o privada.');
    expect(mensaje({ ...buena, limiteUsuarios: 1 })).toBe('Mínimo 2 participantes.');
    expect(mensaje({ ...buena, limiteUsuarios: 51 })).toBe('Máximo 50 participantes.');
    expect(mensaje({ ...buena, limiteUsuarios: 2 })).toBeNull();
    expect(mensaje({ ...buena, limiteUsuarios: 50 })).toBeNull();
  });

  it('valida el nombre y la descripción (límites incluidos)', () => {
    expect(mensaje({ ...buena, nombre: 'ab' })).toBe('El nombre necesita al menos 3 caracteres.');
    expect(mensaje({ ...buena, nombre: 'a'.repeat(61) })).toBe('El nombre no puede pasar de 60 caracteres.');
    expect(mensaje({ ...buena, nombre: 'a'.repeat(60) })).toBeNull();
    expect(mensaje({ ...buena, descripcion: 'd'.repeat(301) })).toBe(
      'La descripción no puede pasar de 300 caracteres.',
    );
    expect(mensaje({ ...buena, descripcion: 'd'.repeat(300) })).toBeNull();
  });

  it('recorta los espacios del nombre', () => {
    const r = crearSalaSchema.safeParse({ ...buena, nombre: '  Álgebra  ' });
    expect(r.success && r.data.nombre).toBe('Álgebra');
    expect(mensaje({ ...buena, nombre: '  ab  ' })).toMatch(/al menos 3/);
  });
});

describe('leerFormularioCrearSala', () => {
  it('convierte los textos del formulario en el objeto del esquema', () => {
    const datos = leerFormularioCrearSala(
      formulario({
        asignaturaId: '3',
        nombre: 'Álgebra',
        descripcion: '  Repaso  ',
        tipo: 'privada',
        password: 'clave1234',
        limiteUsuarios: '10',
      }),
    );
    expect(datos).toEqual({
      asignaturaId: 3,
      nombre: 'Álgebra',
      descripcion: 'Repaso',
      tipo: 'privada',
      password: 'clave1234',
      limiteUsuarios: 10,
    });
  });

  it('los campos vacíos o ausentes: descripción y contraseña sin valor, tipo público, números a 0', () => {
    const datos = leerFormularioCrearSala(formulario({ nombre: 'Álgebra' }));
    expect(datos).toEqual({
      asignaturaId: 0,
      nombre: 'Álgebra',
      descripcion: undefined,
      tipo: 'publica',
      password: undefined,
      limiteUsuarios: 0,
    });
  });

  it('un número no válido (texto o infinito) se convierte en 0', () => {
    const datos = leerFormularioCrearSala(
      formulario({ asignaturaId: 'abc', nombre: 'Álgebra', limiteUsuarios: 'Infinity' }),
    );
    expect(datos.asignaturaId).toBe(0);
    expect(datos.limiteUsuarios).toBe(0);
  });
});

describe('validarFormularioSala', () => {
  it('devuelve ok con un formulario correcto', () => {
    expect(validarFormularioSala(valoresCrear)).toEqual({ ok: true });
  });

  it('devuelve un error por campo', () => {
    const r = validarFormularioSala({ ...valoresCrear, nombre: 'ab', limiteUsuarios: '', asignaturaId: '' });
    expect(r).toEqual({
      ok: false,
      errores: {
        asignaturaId: 'Elige una asignatura.',
        nombre: 'El nombre necesita al menos 3 caracteres.',
        limiteUsuarios: 'Mínimo 2 participantes.',
      },
    });
  });

  it('se queda con el primer error cuando un campo falla varias veces', () => {
    // 1.5 es no entero y además menor que el mínimo: dos problemas en el mismo campo
    const r = validarFormularioSala({ ...valoresCrear, limiteUsuarios: '1.5' });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(Object.keys(r.errores)).toEqual(['limiteUsuarios']);
      expect(typeof r.errores.limiteUsuarios).toBe('string');
    }
  });

  it('una privada sin contraseña da el error en password', () => {
    const r = validarFormularioSala({ ...valoresCrear, tipo: 'privada' });
    expect(r).toMatchObject({ ok: false, errores: { password: expect.stringMatching(/contraseña/) } });
  });
});

describe('salaIdSchema', () => {
  it('acepta un UUID (mayúsculas o minúsculas)', () => {
    expect(salaIdSchema.safeParse(UUID).success).toBe(true);
    expect(salaIdSchema.safeParse(UUID.toUpperCase()).success).toBe(true);
  });

  it('rechaza lo que no es un UUID con el mensaje en español', () => {
    for (const malo of ['', 'abc', '123e4567-e89b-12d3-a456-42661417400', `${UUID}0`]) {
      const r = salaIdSchema.safeParse(malo);
      expect(r.success).toBe(false);
      if (!r.success) expect(r.error.issues[0].message).toBe('La sala no es válida.');
    }
  });
});

describe('editarSalaSchema', () => {
  const buenaEdicion = { salaId: UUID, nombre: 'Álgebra', limiteUsuarios: 10 };
  const msg = (e: unknown) => {
    const r = editarSalaSchema.safeParse(e);
    return r.success ? null : r.error.issues[0].message;
  };

  it('acepta una edición correcta, con o sin descripción', () => {
    expect(editarSalaSchema.safeParse(buenaEdicion).success).toBe(true);
    expect(editarSalaSchema.safeParse({ ...buenaEdicion, descripcion: 'Repaso' }).success).toBe(true);
  });

  it('rechaza un id no válido, un nombre corto y un límite fuera de rango', () => {
    expect(msg({ ...buenaEdicion, salaId: 'x' })).toBe('La sala no es válida.');
    expect(msg({ ...buenaEdicion, nombre: 'ab' })).toMatch(/al menos 3/);
    expect(msg({ ...buenaEdicion, limiteUsuarios: 51 })).toBe('Máximo 50 participantes.');
  });

  it('descarta los campos que no se pueden editar (tipo, contraseña)', () => {
    const r = editarSalaSchema.safeParse({ ...buenaEdicion, tipo: 'privada', password: 'clave1234' });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data).not.toHaveProperty('tipo');
      expect(r.data).not.toHaveProperty('password');
    }
  });
});

describe('leerFormularioEditarSala', () => {
  it('lee y recorta los campos del formulario', () => {
    const datos = leerFormularioEditarSala(
      formulario({ salaId: `  ${UUID}  `, nombre: 'Álgebra', descripcion: '  Repaso  ', limiteUsuarios: ' 12 ' }),
    );
    expect(datos).toEqual({ salaId: UUID, nombre: 'Álgebra', descripcion: 'Repaso', limiteUsuarios: 12 });
  });

  it('los campos ausentes dan cadena vacía, descripción sin valor y límite 0', () => {
    expect(leerFormularioEditarSala(new FormData())).toEqual({
      salaId: '',
      nombre: '',
      descripcion: undefined,
      limiteUsuarios: 0,
    });
  });

  it('un límite no numérico se convierte en 0', () => {
    expect(leerFormularioEditarSala(formulario({ limiteUsuarios: 'diez' })).limiteUsuarios).toBe(0);
  });
});

describe('validarEdicionSala', () => {
  it('devuelve ok con valores correctos', () => {
    expect(validarEdicionSala(valoresEdicion, 0)).toEqual({ ok: true });
  });

  it('acepta un límite igual al número de ocupados', () => {
    expect(validarEdicionSala({ ...valoresEdicion, limiteUsuarios: '5' }, 5)).toEqual({ ok: true });
  });

  it('rechaza un límite menor que los participantes actuales, con el número en el mensaje', () => {
    expect(validarEdicionSala({ ...valoresEdicion, limiteUsuarios: '3' }, 5)).toEqual({
      ok: false,
      errores: { limiteUsuarios: 'No puede ser menor que los participantes actuales (5).' },
    });
  });

  it('devuelve un error por campo del esquema', () => {
    const r = validarEdicionSala({ nombre: 'ab', descripcion: 'd'.repeat(301), limiteUsuarios: '100' }, 0);
    expect(r).toEqual({
      ok: false,
      errores: {
        nombre: 'El nombre necesita al menos 3 caracteres.',
        descripcion: 'La descripción no puede pasar de 300 caracteres.',
        limiteUsuarios: 'Máximo 50 participantes.',
      },
    });
  });

  it('se queda con el primer error cuando un campo falla varias veces', () => {
    const r = validarEdicionSala({ ...valoresEdicion, limiteUsuarios: '1.5' }, 0);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errores)).toEqual(['limiteUsuarios']);
  });
});
