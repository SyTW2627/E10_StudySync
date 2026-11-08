'use client';

import { useActionState, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Eye, EyeOff } from 'lucide-react';
import { iniciarSesion } from '@/lib/auth/login/sesion-actions';
import type { ResultadoAccion } from '@/lib/auth/registro/compartidas';
import type { Vista } from '../login/page';

interface Props {
  setVista: (v: Vista) => void;
}

export default function LoginForm({ setVista }: Props) {
  const [verPassword, setVerPassword] = useState(false);
  // Controlado: React 19 vacía los campos no controlados al terminar la acción, y si
  // la contraseña es incorrecta no hay que obligar a escribir también el correo
  const [correo, setCorreo] = useState('');

  const [estado, accion, entrando] = useActionState<ResultadoAccion, FormData>(
    (_anterior, formData) => iniciarSesion(formData),
    {},
  );

  return (
    <form action={accion} className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-primary">
          Bienvenido de nuevo
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Entra con tu correo de la ULL y vuelve a tu sala.
        </p>
      </div>
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="login-email">Correo institucional</Label>
          <Input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="alu0101234567@ull.edu.es"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="login-password">Contraseña</Label>
          <div className="relative">
            <Input
              id="login-password"
              name="password"
              type={verPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Tu contraseña"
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
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setVista('recuperar')}
            className="text-sm text-accent hover:underline"
          >
            ¿Olvidaste tu contraseña?
          </button>
        </div>
      </div>

      {estado.error && (
        <p role="alert" className="text-sm text-destructive">
          {estado.error}
        </p>
      )}

      <button
        type="submit"
        disabled={entrando}
        className="w-full px-4 py-2.5 text-sm font-semibold bg-accent text-accent-foreground rounded-lg hover:opacity-90 transition-opacity disabled:opacity-60"
      >
        {entrando ? 'Entrando…' : 'Iniciar sesión →'}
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