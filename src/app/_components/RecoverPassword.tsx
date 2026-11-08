'use client';

import { useActionState, useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Eye, EyeOff } from 'lucide-react';
import {
  cambiarContrasena,
  solicitarRecuperacion,
  verificarCodigoRecuperacion,
} from '@/lib/auth/login/recuperar-actions';
import type { ResultadoAccion } from '@/lib/auth/registro/compartidas';
import type { Vista } from '../login/page';

interface Props {
  setVista: (v: Vista) => void;
}

type Fase = 'correo' | 'codigo' | 'password';

// Segundos entre envíos del código: evita agotar el límite de correos de Supabase
const ESPERA_REENVIO = 60;

const estiloBoton =
  'w-full px-4 py-2.5 text-sm font-semibold bg-accent text-accent-foreground rounded-lg hover:opacity-90 transition-opacity disabled:opacity-60';

function MensajeError({ mensaje }: { mensaje?: string }) {
  if (!mensaje) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {mensaje}
    </p>
  );
}

export default function RecoverPassword({ setVista }: Props) {
  const [fase, setFase] = useState<Fase>('correo');
  const [correo, setCorreo] = useState('');
  const [verPassword, setVerPassword] = useState(false);
  const [espera, setEspera] = useState(0);

  // Cuenta atrás del botón de reenviar
  useEffect(() => {
    if (espera <= 0) return;
    const id = setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [espera]);

  // Paso 1: pedir el código
  const [estadoCorreo, accionCorreo, enviando] = useActionState<ResultadoAccion, FormData>(
    async (_anterior, formData) => {
      const r = await solicitarRecuperacion(formData);
      if (r.ok) {
        setCorreo(String(formData.get('email') ?? '').trim().toLowerCase());
        setEspera(ESPERA_REENVIO);
        setFase('codigo');
      }
      return r;
    },
    {},
  );

  // Reenviar el código (misma acción que el paso 1)
  const [estadoReenvio, accionReenvio, reenviando] = useActionState<ResultadoAccion, FormData>(
    async (_anterior, formData) => {
      const r = await solicitarRecuperacion(formData);
      if (r.ok) setEspera(ESPERA_REENVIO);
      return r;
    },
    {},
  );

  // Paso 2: comprobar el código
  const [estadoCodigo, accionCodigo, verificando] = useActionState<ResultadoAccion, FormData>(
    async (_anterior, formData) => {
      const r = await verificarCodigoRecuperacion(formData);
      if (r.ok) setFase('password');
      return r;
    },
    {},
  );

  // Paso 3: contraseña nueva (si va bien, la acción redirige a la página principal)
  const [estadoPassword, accionPassword, guardando] = useActionState<ResultadoAccion, FormData>(
    (_anterior, formData) => cambiarContrasena(formData),
    {},
  );

  if (fase === 'correo') {
    return (
      <form action={accionCorreo} className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-primary">Recupera tu contraseña</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Escribe tu correo de la ULL y te enviaremos un código para crear una nueva.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="rec-email">Correo institucional</Label>
          <Input
            id="rec-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="alu0101234567@ull.edu.es"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
          />
        </div>
        <MensajeError mensaje={estadoCorreo.error} />
        <button type="submit" disabled={enviando} className={estiloBoton}>
          {enviando ? 'Enviando…' : 'Enviar código →'}
        </button>
        <button
          type="button"
          onClick={() => setVista('login')}
          className="w-full text-sm text-muted-foreground hover:text-primary"
        >
          Volver a iniciar sesión
        </button>
      </form>
    );
  }

  if (fase === 'codigo') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-primary">Revisa tu correo</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Si <span className="font-medium text-primary">{correo}</span> tiene una cuenta, le
            hemos enviado un código. Escríbelo aquí.
          </p>
        </div>

        <form action={accionCodigo} className="space-y-4">
          <input type="hidden" name="email" value={correo} />
          <div className="space-y-1.5">
            <Label htmlFor="rec-codigo">Código de verificación</Label>
            <Input
              id="rec-codigo"
              name="token"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={10}
              placeholder="000000"
              className="text-center text-2xl tracking-[0.4em]"
            />
          </div>
          <MensajeError mensaje={estadoCodigo.error} />
          <button type="submit" disabled={verificando} className={estiloBoton}>
            {verificando ? 'Comprobando…' : 'Verificar →'}
          </button>
        </form>

        <div className="space-y-2 text-center text-sm">
          <form action={accionReenvio}>
            <input type="hidden" name="email" value={correo} />
            <button
              type="submit"
              disabled={espera > 0 || reenviando}
              className="text-accent hover:underline disabled:text-muted-foreground disabled:no-underline"
            >
              {espera > 0 ? `Reenviar código (${espera} s)` : 'Reenviar código'}
            </button>
          </form>
          <MensajeError mensaje={estadoReenvio.error} />
          {estadoReenvio.ok && <p className="text-muted-foreground">Te hemos enviado otro código.</p>}
          <button
            type="button"
            onClick={() => setFase('correo')}
            className="text-muted-foreground hover:text-primary"
          >
            Usar otro correo
          </button>
          <button
            type="button"
            onClick={() => setVista('login')}
            className="block w-full text-muted-foreground hover:text-primary"
          >
            Volver a iniciar sesión
          </button>
        </div>
      </div>
    );
  }

  // fase === 'password'
  return (
    <form action={accionPassword} className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-primary">Crea tu nueva contraseña</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Código verificado. Elige una contraseña nueva para entrar.
        </p>
      </div>
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="rec-password">Contraseña nueva</Label>
          <div className="relative">
            <Input
              id="rec-password"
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
        <div className="space-y-1.5">
          <Label htmlFor="rec-confirmacion">Repite la contraseña</Label>
          <Input
            id="rec-confirmacion"
            name="confirmacion"
            type={verPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Repite la contraseña"
          />
        </div>
      </div>
      <MensajeError mensaje={estadoPassword.error} />
      <button type="submit" disabled={guardando} className={estiloBoton}>
        {guardando ? 'Guardando…' : 'Guardar y entrar →'}
      </button>
    </form>
  );
}