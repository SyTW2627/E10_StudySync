import { describe, expect, it } from 'vitest';
import {
  MAX_LONGITUD_MENSAJE,
  MAX_MENSAJES_EN_MEMORIA,
  anadirMensaje,
  crearMensaje,
  esMensajeValido,
  formatearHora,
  validarContenido,
  type MensajeChat,
} from '@/lib/salas/chat';

const mensaje = (over: Partial<MensajeChat> = {}): MensajeChat => ({
  id: 'm-1',
  autorId: 'u-1',
  autorNombre: 'Ana',
  contenido: 'Hola',
  enviadoEn: '2026-11-24T10:00:00.000Z',
  ...over,
});

describe('validarContenido', () => {
  it('recorta los espacios', () => {
    expect(validarContenido('  hola  ')).toEqual({ ok: true, contenido: 'hola' });
  });
  it('rechaza un mensaje vacío o solo con espacios', () => {
    expect(validarContenido('')).toEqual({ ok: false, error: 'El mensaje está vacío' });
    expect(validarContenido('   \n ')).toMatchObject({ ok: false });
  });
  it('acepta justo el máximo y rechaza uno más', () => {
    expect(validarContenido('a'.repeat(MAX_LONGITUD_MENSAJE)).ok).toBe(true);
    const r = validarContenido('a'.repeat(MAX_LONGITUD_MENSAJE + 1));
    expect(r).toMatchObject({ ok: false });
    expect(!r.ok && r.error).toMatch(String(MAX_LONGITUD_MENSAJE));
  });
});

describe('crearMensaje', () => {
  it('rellena id único, autor, contenido y fecha ISO', () => {
    const a = crearMensaje('u-1', 'Ana', 'Hola');
    const b = crearMensaje('u-1', 'Ana', 'Hola');
    expect(a).toMatchObject({ autorId: 'u-1', autorNombre: 'Ana', contenido: 'Hola' });
    expect(a.id).not.toBe(b.id);
    expect(new Date(a.enviadoEn).toISOString()).toBe(a.enviadoEn);
  });
});

describe('esMensajeValido', () => {
  it('acepta un mensaje bien formado', () => expect(esMensajeValido(mensaje())).toBe(true));
  it('rechaza lo que no es un objeto', () => {
    expect(esMensajeValido(null)).toBe(false);
    expect(esMensajeValido('hola')).toBe(false);
    expect(esMensajeValido(undefined)).toBe(false);
  });
  it('rechaza campos con tipos incorrectos o ausentes', () => {
    expect(esMensajeValido({ ...mensaje(), id: 1 })).toBe(false);
    expect(esMensajeValido({ ...mensaje(), autorId: undefined })).toBe(false);
    expect(esMensajeValido({ ...mensaje(), autorNombre: null })).toBe(false);
    expect(esMensajeValido({ ...mensaje(), contenido: 3 })).toBe(false);
    expect(esMensajeValido({ ...mensaje(), enviadoEn: 0 })).toBe(false);
  });
  it('rechaza contenido vacío o demasiado largo', () => {
    expect(esMensajeValido(mensaje({ contenido: '  ' }))).toBe(false);
    expect(esMensajeValido(mensaje({ contenido: 'a'.repeat(MAX_LONGITUD_MENSAJE + 1) }))).toBe(false);
  });
  it('rechaza una fecha no válida', () => {
    expect(esMensajeValido(mensaje({ enviadoEn: 'ayer' }))).toBe(false);
  });
});

describe('anadirMensaje', () => {
  it('añade al final sin modificar la lista original', () => {
    const lista = [mensaje()];
    const nueva = anadirMensaje(lista, mensaje({ id: 'm-2' }));
    expect(nueva.map((m) => m.id)).toEqual(['m-1', 'm-2']);
    expect(lista).toHaveLength(1);
  });
  it('ignora un mensaje repetido (mismo id)', () => {
    const lista = [mensaje()];
    expect(anadirMensaje(lista, mensaje())).toBe(lista);
  });
  it('conserva solo los últimos mensajes', () => {
    const llena = Array.from({ length: MAX_MENSAJES_EN_MEMORIA }, (_, i) => mensaje({ id: `m-${i}` }));
    const nueva = anadirMensaje(llena, mensaje({ id: 'ultimo' }));
    expect(nueva).toHaveLength(MAX_MENSAJES_EN_MEMORIA);
    expect(nueva[0].id).toBe('m-1');
    expect(nueva.at(-1)?.id).toBe('ultimo');
  });
});

describe('formatearHora', () => {
  it('devuelve HH:MM', () => {
    expect(formatearHora('2026-11-24T10:05:00.000Z')).toMatch(/^\d{2}:\d{2}$/);
  });
});
