'use client';

import { useActionState, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Eye, EyeOff } from 'lucide-react';
import { registrar } from '@/lib/auth/registro/register1-actions';
import { erroresRegistro } from '@/lib/auth/registro/registro-validaciones';
import type { ResultadoAccion } from '@/lib/auth/registro/compartidas';
import type { Vista } from '../login/page';

interface Props {
  setVista: (v: Vista) => void;
  setEmail: (email: string) => void;
  // «Soy profesor/a»: se recuerda hasta el paso 2, que es cuando ya hay sesión para pedirlo
  solicitaProfesor: boolean;
  setSolicitaProfesor: (v: boolean) => void;
}

export default function RegisterStep1({
  setVista,
  setEmail,
  solicitaProfesor,
  setSolicitaProfesor,
}: Props) {
  const [verPassword, setVerPassword] = useState(false);

  // 1. Estados de los valores (añadido password para controlarlo)
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [aceptaTerminos, setAceptaTerminos] = useState(false);

  const [estado, accion, enviando] = useActionState<ResultadoAccion, FormData>(
    async (_anterior, formData) => {
      if (formData.get('terminos') !== 'si') {
        return { error: 'Debes aceptar los términos y la política de privacidad.' };
      }
      const r = await registrar(formData);
      if (r.ok) {
        setEmail(String(formData.get('email') ?? '').trim().toLowerCase());
        setVista('registro-2');
      }
      return r;
    },
    {},
  );

  // 2. Errores visuales: se DERIVAN de lo escrito en cada render. No hace falta un estado de
  // errores ni un useEffect (guardarlos aparte obliga a renderizar dos veces por tecla, y
  // ESLint lo marca con react-hooks/set-state-in-effect)
  const errores = erroresRegistro({ nombre, correo, password });

  // 3. Verificación global para habilitar el botón
  const esFormularioValido =
    nombre.length >= 3 &&
    correo.includes('@') &&
    password.length >= 8 &&
    aceptaTerminos;

  return (
    <form action={accion} className="space-y-6">
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-bold tracking-widest text-accent uppercase">
            Paso 1 de 3
          </p>
          <p className="text-xs text-muted-foreground">
            Cuenta · Verificación · Grado
          </p>
        </div>

        <div className="flex gap-1.5 mb-6">
          <div className="h-1 flex-1 rounded-full bg-accent" />
          <div className="h-1 flex-1 rounded-full bg-accent/20" />
          <div className="h-1 flex-1 rounded-full bg-accent/20" />
        </div>

        <h1 className="text-2xl font-semibold text-primary">Crea tu cuenta</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Introduce tus datos para empezar a sincronizar
        </p>
      </div>

      <div className="space-y-4">
        {/* Campo Nombre */}
        <div className="space-y-1.5">
          <Label htmlFor="username" className={errores.nombre ? "text-destructive" : ""}>
            Nombre de usuario
          </Label>
          <Input
            id="username"
            name="nombre"
            autoComplete="name"
            placeholder="Tu nombre de usuario"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className={`transition-colors ${errores.nombre ? 'border-destructive focus-visible:ring-destructive' : ''}`}
          />
          {errores.nombre && (
            <p className="text-[13px] text-destructive mt-1">{errores.nombre}</p>
          )}
        </div>

        {/* Campo Correo */}
        <div className="space-y-1.5">
          <Label htmlFor="reg-email" className={errores.correo ? "text-destructive" : ""}>
            Correo institucional
          </Label>
          <Input
            id="reg-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="alu0101234567@ull.edu.es"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            className={`transition-colors ${errores.correo ? 'border-destructive focus-visible:ring-destructive' : ''}`}
          />
          {errores.correo ? (
            <p className="text-[13px] text-destructive mt-1">{errores.correo}</p>
          ) : (
            <p className="text-[13px] text-muted-foreground mt-1">
              Te enviaremos un código de un solo uso para verificarlo.
            </p>
          )}
        </div>

        {/* Campo Contraseña */}
        <div className="space-y-1.5">
          <Label htmlFor="reg-password" className={errores.password ? "text-destructive" : ""}>
            Contraseña
          </Label>
          <div className="relative">
            <Input
              id="reg-password"
              name="password"
              type={verPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Mínimo 8 caracteres"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`pr-10 transition-colors ${errores.password ? 'border-destructive focus-visible:ring-destructive' : ''}`}
            />
            <button
              type="button"
              onClick={() => setVerPassword(!verPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
            >
              {verPassword ? <Eye size={16} /> : <EyeOff size={16} />}
            </button>
          </div>
          {errores.password && (
            <p className="text-[13px] text-destructive mt-1">{errores.password}</p>
          )}
        </div>

        {/* Checkbox Términos */}
        <div className="flex items-start gap-2 pt-2">
          <Checkbox
            id="terminos"
            className="mt-0.5"
            checked={aceptaTerminos}
            onCheckedChange={(marcado) => setAceptaTerminos(marcado === true)}
          />
          <input type="hidden" name="terminos" value={aceptaTerminos ? 'si' : 'no'} />
          <Label
            htmlFor="terminos"
            className={`text-sm font-normal cursor-pointer leading-snug ${!aceptaTerminos ? 'text-muted-foreground' : 'text-primary'}`}
          >
            Acepto los{' '}
            <a href="#" className="text-accent hover:underline">
              términos y la política de privacidad
            </a>
          </Label>
        </div>

        {/* Checkbox Solicitud de profesor. NO se envía con este formulario: la solicitud necesita
            sesión, así que se recuerda en la página y se crea en el paso 2, al verificar el código */}
        <div className="flex items-start gap-2">
          <Checkbox
            id="solicita-profesor"
            className="mt-0.5"
            checked={solicitaProfesor}
            onCheckedChange={(marcado) => setSolicitaProfesor(marcado === true)}
          />
          <Label
            htmlFor="solicita-profesor"
            className="text-sm font-normal cursor-pointer leading-snug text-muted-foreground"
          >
            Soy profesor/a y quiero solicitar la verificación
            <details className="mt-0.5" onClick={(e) => e.stopPropagation()}>
              <summary className="text-xs text-accent cursor-pointer hover:underline list-none">
                Saber más
              </summary>
              <span className="block text-xs text-muted-foreground mt-0.5">
                Un administrador revisará tu solicitud. Mientras tanto tendrás una cuenta de alumno.
              </span>
            </details>
          </Label>
        </div>
      </div>

      {/* Error de Supabase (ej: Correo ya en uso) */}
      {estado.error && (
        <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-md text-center">
          <p role="alert" className="text-sm font-medium text-destructive">
            {estado.error}
          </p>
        </div>
      )}

      {/* Botón enviar */}
      <button
        type="submit"
        disabled={enviando || !esFormularioValido}
        className={`w-full px-4 py-2.5 text-sm font-semibold rounded-lg transition-all
          ${enviando || !esFormularioValido 
            ? 'bg-muted text-muted-foreground cursor-not-allowed opacity-70' 
            : 'bg-accent text-accent-foreground hover:opacity-90 shadow-sm'
          }`}
      >
        {enviando ? 'Creando cuenta…' : 'Crear cuenta →'}
      </button>

      <p className="text-center text-sm text-muted-foreground/70">
        ¿Necesitas ayuda?{' '}
        <a href="#" className="text-accent hover:underline">
          Contacta con nosotros
        </a>
      </p>
    </form>
  );
}