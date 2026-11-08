'use client';

import { useActionState, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Eye, EyeOff } from 'lucide-react';
import { registrar } from '@/lib/auth/registro/register1-actions';
import type { ResultadoAccion } from '@/lib/auth/registro/compartidas';
import type { Vista } from '../login/page';

interface Props {
  setVista: (v: Vista) => void;
  // El paso 2 necesita saber a qué correo se envió el código
  setEmail: (email: string) => void;
}

export default function RegisterStep1({ setVista, setEmail }: Props) {
  const [verPassword, setVerPassword] = useState(false);
  // Nombre y correo van controlados: React 19 vacía los campos no controlados cuando
  // termina la acción, y si algo falla no hay que obligar a escribirlo todo otra vez
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [aceptaTerminos, setAceptaTerminos] = useState(false);

  const [estado, accion, enviando] = useActionState<ResultadoAccion, FormData>(
    async (_anterior, formData) => {
      if (formData.get('terminos') !== 'si') {
        return { error: 'Debes aceptar los términos y la política de privacidad.' };
      }
      const r = await registrar(formData);
      if (r.ok) {
        // Usuario creado y código enviado: pasar a verificarlo
        setEmail(String(formData.get('email') ?? '').trim().toLowerCase());
        setVista('registro-2');
      }
      return r;
    },
    {},
  );

  return (
    <form action={accion} className="space-y-6">
      <div>
        {/* Cabecera: paso y breadcrumb */}
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-bold tracking-widest text-accent uppercase">
            Paso 1 de 3
          </p>
          <p className="text-xs text-muted-foreground">
            Cuenta · Verificación · Grado
          </p>
        </div>
        {/* Barra de progreso */}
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
        <div className="space-y-1.5">
          <Label htmlFor="username">Nombre de usuario</Label>
          <Input
            id="username"
            name="nombre"
            autoComplete="name"
            placeholder="Tu nombre de usuario"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reg-email">Correo institucional</Label>
          <Input
            id="reg-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="alu0101234567@ull.edu.es"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Te enviaremos un código de un solo uso para verificarlo.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reg-password">Contraseña</Label>
          <div className="relative">
            <Input
              id="reg-password"
              name="password"
              type={verPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Mínimo 8 caracteres"
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setVerPassword(!verPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
            >
              {verPassword ? <Eye size={16} /> : <EyeOff size={16} />}
            </button>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <Checkbox
            id="terminos"
            className="mt-0.5"
            checked={aceptaTerminos}
            onCheckedChange={(marcado) => setAceptaTerminos(marcado === true)}
          />
          {/* El checkbox de shadcn no es un campo nativo: se envía así a la acción */}
          <input type="hidden" name="terminos" value={aceptaTerminos ? 'si' : 'no'} />
          <Label
            htmlFor="terminos"
            className="text-sm font-normal cursor-pointer leading-snug"
          >
            Acepto los{' '}
            <a href="#" className="text-accent hover:underline">
              términos y la política de privacidad
            </a>
          </Label>
        </div>
      </div>

      {estado.error && (
        <p role="alert" className="text-sm text-destructive">
          {estado.error}
        </p>
      )}

      <button
        type="submit"
        disabled={enviando}
        className="w-full px-4 py-2.5 text-sm font-semibold bg-accent text-accent-foreground rounded-lg hover:opacity-90 transition-opacity disabled:opacity-60"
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