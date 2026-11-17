"use client";

import { useState } from "react";
import Link from "next/link";
import PanelIzquierdo from "../_components/PanelIzquierdo";
import LoginForm from "../_components/LoginForm";
import RegisterStep1 from "../_components/RegisterStep1";
import RegisterStep2 from "../_components/RegisterStep2";
import RegisterStep3 from "../_components/RegisterStep3";
import RecoverPassword from "../_components/RecoverPassword";

export type Vista =
  "login" | "registro-1" | "registro-2" | "registro-3" | "recuperar";

export default function PantallaDeInicio() {
  const [vista, setVista] = useState<Vista>("login");
  // El correo se escribe en el paso 1 y lo necesita el paso 2 para verificar el código
  const [email, setEmail] = useState("");
  const mostrarTabs = vista === "login" || vista === "registro-1";
  const [solicitaProfesor, setSolicitaProfesor] = useState(false);
  const [aviso, setAviso] = useState("");

  return (
    <main className="min-h-screen flex">
      <PanelIzquierdo />

      <div className="flex-1 flex items-center justify-center px-8 py-12 bg-background">
        <div className="w-full max-w-md">
          {/* Tabs — solo visibles en login y paso 1 */}
          {mostrarTabs && (
            <div className="flex w-full mb-8 h-12 rounded-full bg-muted p-1">
              <button
                onClick={() => setVista("login")}
                className={`flex-1 rounded-full text-sm font-medium transition-all ${
                  vista === "login"
                    ? "bg-background shadow-sm text-primary"
                    : "text-muted-foreground hover:text-primary"
                }`}
              >
                Iniciar sesión
              </button>
              <button
                onClick={() => setVista("registro-1")}
                className={`flex-1 rounded-full text-sm font-medium transition-all ${
                  vista === "registro-1"
                    ? "bg-background shadow-sm text-primary"
                    : "text-muted-foreground hover:text-primary"
                }`}
              >
                Crear cuenta
              </button>
            </div>
          )}

          {vista === "login" && <LoginForm setVista={setVista} />}
          {vista === "registro-1" && (
            <RegisterStep1
              setVista={setVista}
              setEmail={setEmail}
              solicitaProfesor={solicitaProfesor}
              setSolicitaProfesor={setSolicitaProfesor}
            />
          )}
          {vista === "registro-2" && (
            <RegisterStep2
              email={email}
              setVista={setVista}
              solicitaProfesor={solicitaProfesor}
              onAviso={setAviso}
            />
          )}
          {aviso && vista === "registro-3" && (
            <p
              role="status"
              className="mb-4 rounded-md border p-3 text-sm text-muted-foreground"
            >
              {aviso}
            </p>
          )}
          {vista === "registro-3" && <RegisterStep3 />}
          {vista === "recuperar" && <RecoverPassword setVista={setVista} />}

          {/* TEMPORAL: el paso 3 (grado y curso) lo hace Saray. Hasta que esté, este
              enlace deja entrar con la sesión que ya se ha abierto al verificar el código. */}
          {/* {vista === 'registro-3' && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Paso 3 de 3: pendiente.</p>
              <Link href="/" className="text-sm text-accent hover:underline">
                Entrar en la aplicación
              </Link>
            </div>
          )} */}
        </div>
      </div>
    </main>
  );
}
