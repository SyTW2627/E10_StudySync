'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Eye, EyeOff } from 'lucide-react';
import type { Vista } from '../page';

interface Props {
  setVista: (v: Vista) => void;
}

export default function RegisterStep1({ setVista }: Props) {
  const [verPassword, setVerPassword] = useState(false);

  return (
    <div className="space-y-6">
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
          <Input id="username" placeholder="Tu nombre de usuario" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reg-email">Correo institucional</Label>
          <Input
            id="reg-email"
            type="email"
            placeholder="alu0101234567@ull.edu.es"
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
              type={verPassword ? 'text' : 'password'}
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
          <Checkbox id="terminos" className="mt-0.5" />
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
      {/* TODO SCRUM-33 */}
      <button className="w-full px-4 py-2.5 text-sm font-semibold bg-accent text-accent-foreground rounded-lg hover:opacity-90 transition-opacity">
        Crear cuenta →
      </button>
      <p className="text-center text-sm text-muted-foreground/70">
        ¿Necesitas ayuda?{' '}
        <a href="#" className="text-accent hover:underline">
          Contacta con nosotros
        </a>
      </p>
    </div>
  );
}
