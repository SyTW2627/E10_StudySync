
'use client';

import { useState } from 'react';
import PanelIzquierdo from '../_components/PanelIzquierdo';
import LoginForm from '../_components/LoginForm';
import RegisterStep1 from '../_components/RegisterStep1';

export type Vista =
  'login' | 'registro-1' | 'registro-2' | 'registro-3' | 'recuperar';

export default function PantallaDeInicio() {
  const [vista, setVista] = useState<Vista>('login');
  const mostrarTabs = vista === 'login' || vista === 'registro-1';

  return (
    <main className="min-h-screen flex">
      <PanelIzquierdo />

      <div className="flex-1 flex items-center justify-center px-8 py-12 bg-background">
        <div className="w-full max-w-md">
          {/* Tabs — solo visibles en login y paso 1 */}
          {mostrarTabs && (
            <div className="flex w-full mb-8 h-12 rounded-full bg-muted p-1">
              <button
                onClick={() => setVista('login')}
                className={`flex-1 rounded-full text-sm font-medium transition-all ${
                  vista === 'login'
                    ? 'bg-background shadow-sm text-primary'
                    : 'text-muted-foreground hover:text-primary'
                }`}
              >
                Iniciar sesión
              </button>
              <button
                onClick={() => setVista('registro-1')}
                className={`flex-1 rounded-full text-sm font-medium transition-all ${
                  vista === 'registro-1'
                    ? 'bg-background shadow-sm text-primary'
                    : 'text-muted-foreground hover:text-primary'
                }`}
              >
                Crear cuenta
              </button>
            </div>
          )}

          {vista === 'login' && <LoginForm setVista={setVista} />}
          {vista === 'registro-1' && <RegisterStep1 setVista={setVista} />}
        </div>
      </div>
    </main>
  );
}
