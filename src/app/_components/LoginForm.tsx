'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Eye, EyeOff } from 'lucide-react';
import type { Vista } from '../page';

interface Props {
  setVista: (v: Vista) => void;
}

export default function LoginForm({ setVista }: Props) {
  const router = useRouter();
  const [verPassword, setVerPassword] = useState(false);

  return (
    <div className="space-y-6">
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
            type="email"
            placeholder="alu0101234567@ull.edu.es"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="login-password">Contraseña</Label>
          <div className="relative">
            <Input
              id="login-password"
              type={verPassword ? 'text' : 'password'}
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
          <div className="flex items-center gap-2">
            <Checkbox id="recordarme" />
            <Label
              htmlFor="recordarme"
              className="text-sm font-normal cursor-pointer"
            >
              Recordarme
            </Label>
          </div>
          {/* TODO SCRUM-50 */}
          <a href="#" className="text-sm text-accent hover:underline">
            ¿Olvidaste tu contraseña?
          </a>
        </div>
      </div>
      <button
        onClick={() => router.push('/dashboard')}
        className="w-full px-4 py-2.5 text-sm font-semibold bg-accent text-accent-foreground rounded-lg hover:opacity-90 transition-opacity"
      >
        Iniciar sesión →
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
