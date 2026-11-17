'use client';

import { useActionState, useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { reenviarCodigo, verificarCodigo } from '@/lib/auth/registro/register2-actions';
import type { ResultadoAccion } from '@/lib/auth/registro/compartidas';
import type { Vista } from '../login/page';

interface Props {
  email: string;
  setVista: (v: Vista) => void;
  solicitaProfesor: boolean; // lo eligió en el paso 1
  onAviso?: (aviso: string) => void; // algo que no salió bien pero no impide seguir
}

// Segundos entre reenvíos: evita agotar el límite de correos por hora de Supabase
const ESPERA_REENVIO = 60;

export default function RegisterStep2({ email, setVista, solicitaProfesor, onAviso }: Props) {
  const [espera, setEspera] = useState(ESPERA_REENVIO);

  // Cuenta atrás del botón de reenviar
  useEffect(() => {
    if (espera <= 0) return;
    const id = setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [espera]);

  const [estadoCodigo, accionCodigo, verificando] = useActionState<ResultadoAccion, FormData>(
    async (_anterior, formData) => {
      const r = await verificarCodigo(formData);
      // Código correcto: la sesión ya está abierta, pasar a elegir el grado
      if (r.ok) {
        // Si la solicitud de profesor falló, la cuenta está creada igualmente: se avisa
        if (r.aviso) onAviso?.(r.aviso);
        setVista('registro-3');
      }
      return r;
    },
    {},
  );

  const [estadoReenvio, accionReenvio, reenviando] = useActionState<ResultadoAccion, FormData>(
    async (_anterior, formData) => {
      const r = await reenviarCodigo(formData);
      if (r.ok) setEspera(ESPERA_REENVIO);
      return r;
    },
    {},
  );

  return (
    <div className="space-y-6">
      <div>
        {/* Cabecera: paso y breadcrumb */}
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-bold tracking-widest text-accent uppercase">
            Paso 2 de 3
          </p>
          <p className="text-xs text-muted-foreground">
            Cuenta · Verificación · Grado
          </p>
        </div>
        {/* Barra de progreso */}
        <div className="flex gap-1.5 mb-6">
          <div className="h-1 flex-1 rounded-full bg-accent" />
          <div className="h-1 flex-1 rounded-full bg-accent" />
          <div className="h-1 flex-1 rounded-full bg-accent/20" />
        </div>
        <h1 className="text-2xl font-semibold text-primary">Verifica tu correo</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Hemos enviado un código a{' '}
          <span className="font-medium text-primary">{email}</span>. Escríbelo aquí para
          continuar.
        </p>
      </div>

      <form action={accionCodigo} className="space-y-4">
        <input type="hidden" name="email" value={email} />
        {/* La solicitud de profesor se crea al verificar el código, que es cuando ya hay sesión */}
        <input type="hidden" name="solicitaProfesor" value={solicitaProfesor ? 'si' : 'no'} />
        <div className="space-y-1.5">
          <Label htmlFor="codigo-otp">Código de verificación</Label>
          <Input
            id="codigo-otp"
            name="token"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={10}
            placeholder="000000"
            className="text-center text-2xl tracking-[0.4em]"
          />
        </div>

        {estadoCodigo.error && (
          <p role="alert" className="text-sm text-destructive">
            {estadoCodigo.error}
          </p>
        )}

        <button
          type="submit"
          disabled={verificando}
          className="w-full px-4 py-2.5 text-sm font-semibold bg-accent text-accent-foreground rounded-lg hover:opacity-90 transition-opacity disabled:opacity-60"
        >
          {verificando ? 'Comprobando…' : 'Verificar →'}
        </button>
      </form>

      <div className="space-y-2 text-center text-sm">
        <form action={accionReenvio}>
          <input type="hidden" name="email" value={email} />
          <button
            type="submit"
            disabled={espera > 0 || reenviando}
            className="text-accent hover:underline disabled:text-muted-foreground disabled:no-underline"
          >
            {espera > 0 ? `Reenviar código (${espera} s)` : 'Reenviar código'}
          </button>
        </form>
        {estadoReenvio.error && (
          <p role="alert" className="text-destructive">
            {estadoReenvio.error}
          </p>
        )}
        {estadoReenvio.ok && (
          <p className="text-muted-foreground">Te hemos enviado otro código.</p>
        )}
        <button
          type="button"
          onClick={() => setVista('registro-1')}
          className="text-muted-foreground hover:text-primary"
        >
          Usar otro correo
        </button>
      </div>
    </div>
  );
}