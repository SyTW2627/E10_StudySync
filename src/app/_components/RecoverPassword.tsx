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

const ESPERA_REENVIO = 60;

function MensajeError({ mensaje }: { mensaje?: string }) {
  if (!mensaje) return null;
  return (
    <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-md text-center">
      <p role="alert" className="text-sm font-medium text-destructive">
        {mensaje}
      </p>
    </div>
  );
}

export default function RecoverPassword({ setVista }: Props) {
  const [fase, setFase] = useState<Fase>('correo');
  const [espera, setEspera] = useState(0);
  const [verPassword, setVerPassword] = useState(false);
  
  // 1. Estados de valores para validación
  const [correo, setCorreo] = useState('');
  const [codigo, setCodigo] = useState('');
  const [nuevaPassword, setNuevaPassword] = useState('');
  const [confirmacion, setConfirmacion] = useState('');

  // 2. Estados de errores visuales
  const [errores, setErrores] = useState({
    correo: '',
    codigo: '',
    password: '',
    confirmacion: ''
  });

  // Cuenta atrás del botón de reenviar
  useEffect(() => {
    if (espera <= 0) return;
    const id = setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [espera]);

  // Validaciones en tiempo real
  useEffect(() => {
    const nuevosErrores = { correo: '', codigo: '', password: '', confirmacion: '' };
    
    // Fase Correo
    if (correo && !correo.includes('@')) {
      nuevosErrores.correo = 'Introduce un correo válido';
    }
    
    // Fase Código
    if (codigo && codigo.length < 6) {
      nuevosErrores.codigo = 'El código suele tener 6 dígitos';
    }

    // Fase Password
    if (nuevaPassword && nuevaPassword.length < 8) {
      nuevosErrores.password = 'Mínimo 8 caracteres';
    }
    if (confirmacion && confirmacion !== nuevaPassword) {
      nuevosErrores.confirmacion = 'Las contraseñas no coinciden';
    }
    
    setErrores(nuevosErrores);
  }, [correo, codigo, nuevaPassword, confirmacion]);

  // Acciones (mantienen tu misma lógica)
  const [estadoCorreo, accionCorreo, enviando] = useActionState<ResultadoAccion, FormData>(
    async (_anterior, formData) => {
      const r = await solicitarRecuperacion(formData);
      if (r.ok) {
        setEspera(ESPERA_REENVIO);
        setFase('codigo');
      }
      return r;
    },
    {},
  );

  const [estadoReenvio, accionReenvio, reenviando] = useActionState<ResultadoAccion, FormData>(
    async (_anterior, formData) => {
      const r = await solicitarRecuperacion(formData);
      if (r.ok) setEspera(ESPERA_REENVIO);
      return r;
    },
    {},
  );

  const [estadoCodigo, accionCodigo, verificando] = useActionState<ResultadoAccion, FormData>(
    async (_anterior, formData) => {
      const r = await verificarCodigoRecuperacion(formData);
      if (r.ok) setFase('password');
      return r;
    },
    {},
  );

  const [estadoPassword, accionPassword, guardando] = useActionState<ResultadoAccion, FormData>(
    (_anterior, formData) => cambiarContrasena(formData),
    {},
  );

  // FASE 1: PEDIR CORREO
  if (fase === 'correo') {
    const correoValido = correo.includes('@');
    
    return (
      <form action={accionCorreo} className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-primary">Recupera tu contraseña</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Escribe tu correo de la ULL y te enviaremos un código para crear una nueva.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="rec-email" className={errores.correo ? "text-destructive" : ""}>
            Correo institucional
          </Label>
          <Input
            id="rec-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="alu0101234567@ull.edu.es"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            className={`transition-colors ${errores.correo ? 'border-destructive focus-visible:ring-destructive' : ''}`}
          />
          {errores.correo && <p className="text-[13px] text-destructive mt-1">{errores.correo}</p>}
        </div>
        
        <MensajeError mensaje={estadoCorreo.error} />
        
        <button 
          type="submit" 
          disabled={enviando || !correoValido} 
          className={`w-full px-4 py-2.5 text-sm font-semibold rounded-lg transition-all ${
            enviando || !correoValido 
              ? 'bg-muted text-muted-foreground cursor-not-allowed opacity-70' 
              : 'bg-accent text-accent-foreground hover:opacity-90 shadow-sm'
          }`}
        >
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

  // FASE 2: CÓDIGO
  if (fase === 'codigo') {
    const codigoValido = codigo.length > 0;
    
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
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              className="text-center text-2xl tracking-[0.4em]"
            />
          </div>
          
          <MensajeError mensaje={estadoCodigo.error} />
          
          <button 
            type="submit" 
            disabled={verificando || !codigoValido} 
            className={`w-full px-4 py-2.5 text-sm font-semibold rounded-lg transition-all ${
              verificando || !codigoValido 
                ? 'bg-muted text-muted-foreground cursor-not-allowed opacity-70' 
                : 'bg-accent text-accent-foreground hover:opacity-90 shadow-sm'
            }`}
          >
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
            className="text-muted-foreground hover:text-primary mt-2 block w-full text-center"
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

  // FASE 3: CONTRASEÑA NUEVA
  const passwordValida = nuevaPassword.length >= 8 && confirmacion === nuevaPassword;

  return (
    <form action={accionPassword} className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-primary">Crea tu nueva contraseña</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Código verificado. Elige una contraseña nueva para entrar.
        </p>
      </div>
      <div className="space-y-4">
        
        {/* Campo Nueva Contraseña */}
        <div className="space-y-1.5">
          <Label htmlFor="rec-password" className={errores.password ? "text-destructive" : ""}>
            Contraseña nueva
          </Label>
          <div className="relative">
            <Input
              id="rec-password"
              name="password"
              type={verPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Mínimo 8 caracteres"
              value={nuevaPassword}
              onChange={(e) => setNuevaPassword(e.target.value)}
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
          {errores.password && <p className="text-[13px] text-destructive mt-1">{errores.password}</p>}
        </div>

        {/* Campo Confirmación */}
        <div className="space-y-1.5">
          <Label htmlFor="rec-confirmacion" className={errores.confirmacion ? "text-destructive" : ""}>
            Repite la contraseña
          </Label>
          <Input
            id="rec-confirmacion"
            name="confirmacion"
            type={verPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Repite la contraseña"
            value={confirmacion}
            onChange={(e) => setConfirmacion(e.target.value)}
            className={`transition-colors ${errores.confirmacion ? 'border-destructive focus-visible:ring-destructive' : ''}`}
          />
          {errores.confirmacion && <p className="text-[13px] text-destructive mt-1">{errores.confirmacion}</p>}
        </div>

      </div>
      
      <MensajeError mensaje={estadoPassword.error} />
      
      <button 
        type="submit" 
        disabled={guardando || !passwordValida} 
        className={`w-full px-4 py-2.5 text-sm font-semibold rounded-lg transition-all ${
          guardando || !passwordValida 
            ? 'bg-muted text-muted-foreground cursor-not-allowed opacity-70' 
            : 'bg-accent text-accent-foreground hover:opacity-90 shadow-sm'
        }`}
      >
        {guardando ? 'Guardando…' : 'Guardar y entrar →'}
      </button>
    </form>
  );
}