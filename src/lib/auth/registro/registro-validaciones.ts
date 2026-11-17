// src/lib/auth/registro/registro-validaciones.ts
//
// Errores en vivo de los campos del paso 1 del registro. Es una función PURA: se llama directamente
// al renderizar. No hace falta un useEffect ni un useState de errores, porque el error es un dato que
// se DERIVA de lo escrito. (La acción del servidor vuelve a validar, y es la que exige que el correo
// sea de la ULL.)
export type CamposRegistro = { nombre: string; correo: string; password: string };
export type ErroresRegistro = Record<keyof CamposRegistro, string>;

// Un campo vacío no da error mientras se escribe
export function erroresRegistro(c: CamposRegistro): ErroresRegistro {
  return {
    nombre: c.nombre && c.nombre.length < 3 ? 'El nombre debe tener al menos 3 caracteres' : '',
    correo: c.correo && !c.correo.includes('@') ? 'Introduce un correo válido' : '',
    password:
      c.password && c.password.length < 8 ? 'La contraseña debe tener mínimo 8 caracteres' : '',
  };
}