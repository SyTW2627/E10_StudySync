import { describe, expect, it } from 'vitest';
import {
  ATRIBUTO_ACCEPT_FICHEROS,
  MAX_TAMANO_BYTES,
  TIPOS_FICHERO_BASE,
  construirAccept,
  construirRutaStorage,
  formatearTamano,
  obtenerExtension,
  sanitizarNombreFichero,
  validarFichero,
  type TipoFicheroPermitido,
} from '@/lib/ficheros/validaciones';

describe('obtenerExtension', () => {
  it('extrae la extensión en minúsculas y devuelve cadena vacía si no hay una válida', () => {
    expect(obtenerExtension('Tema1.PDF')).toBe('.pdf');
    expect(obtenerExtension('apuntes.v2.docx')).toBe('.docx');
    expect(obtenerExtension('sin_extension')).toBe('');
    expect(obtenerExtension('.env')).toBe('');
    expect(obtenerExtension('archivo.')).toBe('');
  });
});

describe('validarFichero', () => {
  it('acepta los 4 formatos base dentro del límite de tamaño', () => {
    for (const tipo of TIPOS_FICHERO_BASE) {
      const res = validarFichero({
        name: `documento${tipo.extension}`,
        size: 1024,
        type: tipo.mime,
      });
      expect(res).toEqual({
        ok: true,
        mime: tipo.mime,
        extension: tipo.extension,
        etiqueta: tipo.etiqueta,
      });
    }
  });

  it('acepta exactamente el límite de 10 MB y rechaza si lo supera por 1 byte', () => {
    const justo = validarFichero({
      name: 'tema.pdf',
      size: MAX_TAMANO_BYTES,
      type: 'application/pdf',
    });
    expect(justo.ok).toBe(true);

    const excedido = validarFichero({
      name: 'tema.pdf',
      size: MAX_TAMANO_BYTES + 1,
      type: 'application/pdf',
    });
    expect(excedido).toEqual({
      ok: false,
      error: 'El archivo supera el límite máximo de 10 MB.',
    });
  });

  it('rechaza archivos vacíos o con tamaño no válido', () => {
    expect(
      validarFichero({ name: 'vacio.pdf', size: 0, type: 'application/pdf' })
    ).toEqual({ ok: false, error: 'El archivo está vacío.' });

    expect(
      validarFichero({ name: 'raro.pdf', size: Number.NaN, type: 'application/pdf' })
    ).toEqual({ ok: false, error: 'El archivo está vacío.' });
  });

  it('acepta archivos válidos cuando el navegador no envía MIME (type vacío)', () => {
    const res = validarFichero({
      name: 'presentacion.pptx',
      size: 2048,
      type: '',
    });
    expect(res).toEqual({
      ok: true,
      mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      extension: '.pptx',
      etiqueta: 'PPTX',
    });
  });

  it('rechaza extensiones no permitidas y archivos con MIME incompatible con su extensión', () => {
    const jpg = validarFichero({
      name: 'foto.jpg',
      size: 500,
      type: 'image/jpeg',
    });
    expect(jpg).toEqual({
      ok: false,
      error: 'Formato no permitido. Solo se aceptan archivos PDF, PNG, DOCX, PPTX.',
    });

    const suplantado = validarFichero({
      name: 'falso.pdf',
      size: 500,
      type: 'image/jpeg',
    });
    expect(suplantado).toEqual({
      ok: false,
      error: 'El tipo de archivo no coincide con su extensión (PDF).',
    });
  });

  it('permite ampliar formatos con tipos adicionales (p. ej. por grado)', () => {
    const extraInformatica: TipoFicheroPermitido[] = [
      ...TIPOS_FICHERO_BASE,
      { extension: '.py', mime: 'text/x-python', etiqueta: 'PY' },
    ];

    const res = validarFichero(
      { name: 'practica.py', size: 300, type: 'text/x-python' },
      extraInformatica
    );
    expect(res).toEqual({
      ok: true,
      mime: 'text/x-python',
      extension: '.py',
      etiqueta: 'PY',
    });
    expect(construirAccept(extraInformatica)).toContain('.py');
    expect(ATRIBUTO_ACCEPT_FICHEROS).toContain('.pdf');
  });
});

describe('sanitizarNombreFichero y construirRutaStorage', () => {
  it('limpia acentos, espacios y caracteres especiales conservando la extensión', () => {
    expect(sanitizarNombreFichero('Tema 1: Álgebra lineal (v2).PDF')).toBe(
      'Tema_1_Algebra_lineal_v2.pdf'
    );
    expect(sanitizarNombreFichero('$$$.docx')).toBe('archivo.docx');
    expect(sanitizarNombreFichero('apuntes sueltos')).toBe('apuntes_sueltos');
  });

  it('genera la ruta con el salaId como carpeta raíz', () => {
    const salaId = '11111111-1111-1111-1111-111111111111';
    expect(construirRutaStorage(salaId, 'Tema 1.pdf', 'abc-123')).toBe(
      `${salaId}/abc-123-Tema_1.pdf`
    );

    const rutaAuto = construirRutaStorage(salaId, 'esquema.png');
    expect(rutaAuto.startsWith(`${salaId}/`)).toBe(true);
    expect(rutaAuto.endsWith('-esquema.png')).toBe(true);
  });
});

describe('formatearTamano', () => {
  it('formatea correctamente en B, KB y MB', () => {
    expect(formatearTamano(-10)).toBe('0 B');
    expect(formatearTamano(0)).toBe('0 B');
    expect(formatearTamano(512)).toBe('512 B');
    expect(formatearTamano(1024)).toBe('1 KB');
    expect(formatearTamano(1536)).toBe('1.5 KB');
    expect(formatearTamano(1024 * 1024)).toBe('1 MB');
    expect(formatearTamano(2.5 * 1024 * 1024)).toBe('2.5 MB');
    expect(formatearTamano(MAX_TAMANO_BYTES)).toBe('10 MB');
  });
});