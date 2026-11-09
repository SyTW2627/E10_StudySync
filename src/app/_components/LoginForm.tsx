'use client';

import { useActionState, useState, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Eye, EyeOff } from 'lucide-react';
import { iniciarSesion } from '@/lib/auth/login/sesion-actions';
import type { ResultadoAccion } from '@/lib/auth/registro/compartidas';
import type { Vista } from '../login/page';

interface Props {
  setVista: (v: Vista) => void;
}

export default function LoginForm({ setVista }: Props) {
  const [verPassword, setVerPassword] = useState(false);
  
  // 1. Estados para los valores
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');

  // 2. Estados para los errores visuales
  const [errores, setErrores] = useState({
    correo: '',
    password: ''
  });

  const [estado, accion, entrando] = useActionState<ResultadoAccion, FormData>(
    (_anterior, formData) => iniciarSesion(formData),
    {},
  );

  // 3. Lógica de validación en tiempo real
  useEffect(() => {
    const nuevosErrores = { correo: '', password: '' };
    
    // Solo validamos el correo si ya ha empezado a escribir algo
    if (correo && !correo.includes('@')) {
      nuevosErrores.correo = 'Introduce un correo válido (ej: @ull.edu.es)';
    }
    
    setErrores(nuevosErrores);
  }, [correo]);

  // 4. Verificamos si el formulario es válido para habilitar el botón
  const esFormularioValido = correo.includes('@') && password.length > 0;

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
        {/* Campo Correo */}
        <div className="space-y-1.5">
          <Label htmlFor="login-email" className={errores.correo ? "text-destructive" : ""}>
            Correo institucional
          </Label>
          <Input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="alu0101234567@ull.edu.es"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            className={`transition-colors ${errores.correo ? 'border-destructive focus-visible:ring-destructive' : ''}`}
          />
          {/* Mensaje de error chiquitito debajo del input */}
          {errores.correo && (
            <p className="text-[13px] text-destructive mt-1">{errores.correo}</p>
          )}
        </div>

        {/* Campo Contraseña */}
        <div className="space-y-1.5">
          <Label htmlFor="login-password">Contraseña</Label>
          <div className="relative">
            <Input
              id="login-password"
              name="password"
              type={verPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Tu contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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

      {/* Error que viene del Backend (ej: Contraseña incorrecta) */}
      {estado.error && (
        <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-md text-center">
          <p role="alert" className="text-sm font-medium text-destructive">
            {estado.error}
          </p>
        </div>
      )}

      {/* Botón enviar inteligente */}
      <button
        type="submit"
        disabled={entrando || !esFormularioValido}
        className={`w-full px-4 py-2.5 text-sm font-semibold rounded-lg transition-all
          ${entrando || !esFormularioValido 
            ? 'bg-muted text-muted-foreground cursor-not-allowed opacity-70' 
            : 'bg-accent text-accent-foreground hover:opacity-90 shadow-sm'
          }`}
      >
        {entrando ? 'Comprobando credenciales…' : 'Iniciar sesión →'}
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