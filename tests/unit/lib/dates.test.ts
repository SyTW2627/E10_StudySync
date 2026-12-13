import { describe, expect, it } from 'vitest';
import { calcularRachas, fechaMadrid, horaMadrid, sumarDias } from '@/lib/fechas';

describe('fechaMadrid y horaMadrid', () => {
  it('usa la hora de Madrid, no la UTC', () => {
    // 23:30 UTC del 1 de julio son las 01:30 del 2 de julio en Madrid (horario de verano)
    expect(fechaMadrid('2026-07-01T23:30:00Z')).toBe('2026-07-02');
    expect(horaMadrid('2026-07-01T23:30:00Z')).toBe(1);
    // En invierno la diferencia es de una hora
    expect(fechaMadrid(new Date('2026-12-31T22:59:00Z'))).toBe('2026-12-31');
    expect(fechaMadrid(new Date('2026-12-31T23:00:00Z'))).toBe('2027-01-01');
    expect(horaMadrid(new Date('2026-12-31T06:00:00Z'))).toBe(7);
  });
});

describe('sumarDias', () => {
  it('suma y resta días cruzando meses y años', () => {
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
    expect(sumarDias('2026-03-29', 1)).toBe('2026-03-30'); // cambio de hora: no afecta
  });
});

describe('calcularRachas', () => {
  const ahora = new Date('2026-12-08T12:00:00Z');

  it('sin sesiones no hay racha', () => {
    expect(calcularRachas([], ahora)).toEqual({ actual: 0, record: 0 });
  });

  it('cuenta los días seguidos hasta hoy y el récord', () => {
    const sesiones = [
      '2026-11-01T10:00:00Z',
      '2026-11-02T10:00:00Z',
      '2026-11-03T10:00:00Z',
      '2026-11-04T10:00:00Z',
      '2026-12-07T10:00:00Z',
      '2026-12-08T09:00:00Z',
      '2026-12-08T11:00:00Z', // el mismo día cuenta una vez
    ];
    expect(calcularRachas(sesiones, ahora)).toEqual({ actual: 2, record: 4 });
  });

  it('la racha sigue viva si el último día fue ayer', () => {
    expect(calcularRachas(['2026-12-06T10:00:00Z', '2026-12-07T10:00:00Z'], ahora)).toEqual({
      actual: 2,
      record: 2,
    });
  });

  it('la racha se pierde si pasa un día entero sin estudiar', () => {
    expect(calcularRachas(['2026-12-05T10:00:00Z', '2026-12-06T10:00:00Z'], ahora)).toEqual({
      actual: 0,
      record: 2,
    });
  });

  it('una sesión que termina pasada la medianoche de Madrid cuenta para el día siguiente', () => {
    // 22:30 UTC del 5 son las 23:30 del 5 en Madrid; 23:30 UTC del 6 son las 00:30 del 7.
    // En UTC serían los días 5 y 6 (racha caducada); en Madrid son el 5 y el 7 (sin racha),
    // y con otra sesión el 8 la racha actual es 7-8
    const sesiones = ['2026-12-05T22:30:00Z', '2026-12-06T23:30:00Z', '2026-12-08T10:00:00Z'];
    expect(calcularRachas(sesiones, ahora)).toEqual({ actual: 2, record: 2 });
  });

  it('usa la fecha actual si no se le pasa ninguna', () => {
    expect(calcularRachas([new Date()]).actual).toBe(1);
  });
});
