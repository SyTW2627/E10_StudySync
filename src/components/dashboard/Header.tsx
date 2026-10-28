'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Bell, Search, Menu } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

export default function Header() {
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  return (
    <header className="flex items-center justify-between border-b border-border px-6 py-4 bg-background relative z-50">
      {/* Logo y Navegación */}
      <div className="flex items-center gap-8">
        <div className="flex items-center gap-2 font-bold text-xl text-primary">
          <Image
            src="/brand/logo.svg"
            alt="StudySync Logo"
            width={24}
            height={24}
          />
          StudySync
        </div>

        <nav className="hidden md:flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Link
            href="/dashboard"
            className="bg-muted text-primary px-3 py-1.5 rounded-md"
          >
            Inicio
          </Link>
          <Link
            href="/explorar"
            className="px-3 py-1.5 hover:text-primary transition-colors"
          >
            Explorar salas
          </Link>
          <Link
            href="/historial"
            className="px-3 py-1.5 hover:text-primary transition-colors"
          >
            Historial
          </Link>
          <Link
            href="/logros"
            className="px-3 py-1.5 hover:text-primary transition-colors"
          >
            Logros
          </Link>
        </nav>
      </div>

      {/* Buscador, Notificaciones y Perfil */}
      <div className="flex items-center gap-4">
        <div className="relative hidden md:block w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Buscar salas, asignaturas o personas"
            className="pl-9 bg-background border border-border rounded-full text-sm shadow-none focus-visible:ring-1 focus-visible:ring-ring"
          />
        </div>

        <div className="relative p-2 cursor-pointer text-foreground">
          <Bell className="w-5 h-5" />
          <span className="absolute top-0 right-0 w-4 h-4 bg-accent text-accent-foreground text-[10px] font-bold flex items-center justify-center rounded-full border-2 border-background">
            3
          </span>
        </div>

        {/* Botón de perfil (Disparador del menú) */}
        <div
          onClick={() => setIsProfileOpen(!isProfileOpen)}
          className="flex items-center gap-3 border border-border rounded-full py-1.5 px-3 cursor-pointer hover:bg-muted/50 transition-colors"
        >
          <Menu className="w-4 h-4 text-muted-foreground" />
          <div className="flex flex-col hidden sm:flex">
            <span className="text-sm font-bold text-primary leading-none">
              @pabloph
            </span>
            <span className="text-[10px] text-muted-foreground mt-0.5">
              Nivel 4 · 2 amigos en línea
            </span>
          </div>
          <Avatar className="w-7 h-7">
            <AvatarImage src="" alt="@pabloph" />
            <AvatarFallback className="bg-secondary text-secondary-foreground text-xs font-bold">
              PH
            </AvatarFallback>
          </Avatar>
        </div>
      </div>

      {/* Panel Flotante Derecho (Mockup) */}
      {isProfileOpen && (
        <>
          {/* Capa invisible para cerrar al hacer clic fuera */}
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsProfileOpen(false)}
          />

          {/* Tarjeta de perfil en construcción */}
          <div className="absolute top-[72px] right-6 w-[340px] bg-card border border-border rounded-2xl shadow-xl z-50 overflow-hidden animate-in slide-in-from-top-2 fade-in duration-200">
            <div className="p-8 flex flex-col items-center justify-center min-h-[400px] text-center">
              <span className="bg-accent/10 text-accent font-bold px-3 py-1 rounded-full text-sm mb-3">
                En construcción
              </span>
              <p className="text-muted-foreground text-sm">
                Próximamente aquí verás tu progreso de nivel, XP y lista de
                amigos interactiva.
              </p>
            </div>
          </div>
        </>
      )}
    </header>
  );
}
