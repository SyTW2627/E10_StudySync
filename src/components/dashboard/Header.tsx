'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Menu } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { createClient } from '@/lib/supabase/client';
import MenuDesplegableUsuario from '@/components/dashboard/DropDownMenu';
import NotificacionesDropdown from '@/components/dashboard/NotificacionesDropdown';

type InfoHeader = {
  nombre: string;
  iniciales: string;
  avatar_url?: string;
  nivel: number;
  amigosOnline: number;
};

export default function Header() {
  const pathname = usePathname();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [infoUsuario, setInfoUsuario] = useState<InfoHeader | null>(null);

  const [esAdmin, setEsAdmin] = useState(false);

  useEffect(() => {
    setEsAdmin(localStorage.getItem('studysync-rol') === 'admin');
  }, []);

  useEffect(() => {
    async function cargarInfoCabecera() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // 1. Cargar perfil básico
      const { data: perfilBd } = await supabase
        .from('perfiles')
        .select('nombre, avatar_url, rol')
        .eq('id', user.id)
        .maybeSingle();

      const rolObtenido = perfilBd?.rol ?? 'estudiante';
      setEsAdmin(rolObtenido === 'admin');
      localStorage.setItem('studysync-rol', rolObtenido);

      const nombreUsuario =
        perfilBd?.nombre || user.email?.split('@')[0] || 'Usuario';
      const iniciales = nombreUsuario.substring(0, 2).toUpperCase();

      // 2. Calcular Nivel
      const { data: misLogrosBd } = await supabase
        .from('usuario_logros')
        .select('logro_id')
        .eq('user_id', user.id);

      const { data: catalogoLogros } = (await supabase
        .from('logros')
        .select('*')) as { data: any[] | null };

      let xpCalculada = 0;
      if (misLogrosBd && catalogoLogros) {
        misLogrosBd.forEach((ul) => {
          const logro = catalogoLogros.find((l) => l.id === ul.logro_id);
          if (logro) {
            const multiplicador = logro.tipo_metrica === 'horas' ? 10 : 30;
            xpCalculada += 50 + logro.cantidad_requerida * multiplicador;
          }
        });
      }
      const nivelCalculado = Math.floor(xpCalculada / 500) + 1;

      // 3. Contar amigos en línea
      const { data: amistades } = await supabase
        .from('amistades')
        .select('solicitante_id, receptor_id')
        .eq('estado', 'aceptada')
        .or(`solicitante_id.eq.${user.id},receptor_id.eq.${user.id}`);

      let amigosActivosCount = 0;
      if (amistades && amistades.length > 0) {
        const idsAmigos = amistades.map((a) =>
          a.solicitante_id === user.id ? a.receptor_id : a.solicitante_id
        );

        const { count } = await supabase
          .from('participantes')
          .select('usuario_id', { count: 'exact', head: true })
          .in('usuario_id', idsAmigos)
          .is('salida_en', null);

        amigosActivosCount = count || 0;
      }

      setInfoUsuario({
        nombre: nombreUsuario,
        iniciales: iniciales,
        avatar_url: perfilBd?.avatar_url ?? undefined,
        nivel: nivelCalculado,
        amigosOnline: amigosActivosCount,
      });
    }

    cargarInfoCabecera();
  }, []);

  const navLinks = [
    { name: 'Inicio', href: '/' },
    { name: 'Explorar salas', href: '/explore-rooms' },
    { name: 'Historial', href: '/history' },
    { name: 'Logros', href: '/logros' },
    ...(esAdmin ? [{ name: 'Admin', href: '/admin' }] : []),
  ];

  return (
    <header className="border-b border-border bg-background relative z-50">
      <div className="flex items-center justify-between px-4 sm:px-6 py-4">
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
  
          <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-2 text-sm font-medium text-muted-foreground">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.name}
                  href={link.href}
                  className={`px-3 py-1.5 transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-purple-100 text-purple-700 rounded-full font-bold'
                      : 'hover:text-primary'
                  }`}
                >
                  {link.name}
                </Link>
              );
            })}
          </nav>
        </div>
  
        <div className="flex items-center gap-4">
          <NotificacionesDropdown
            abierto={isNotificationsOpen}
            onToggle={() => {
              setIsNotificationsOpen((prev) => !prev);
              setIsProfileOpen(false);
            }}
            onCerrar={() => setIsNotificationsOpen(false)}
          />

          {/* BOTÓN DEL PERFIL DINÁMICO */}
          <div
            onClick={() => {
              setIsProfileOpen((prev) => !prev);
              setIsNotificationsOpen(false);
            }}
            className="flex items-center gap-3 border border-border rounded-full py-1.5 px-3 cursor-pointer hover:bg-muted/50 transition-colors"
          >
            <Menu className="w-4 h-4 text-muted-foreground" />
            
            {infoUsuario ? (
              <>
                <div className="flex flex-col hidden sm:flex">
                  <span className="text-sm font-bold text-primary leading-none">
                    @{infoUsuario.nombre}
                  </span>
                  <span className="text-[10px] text-muted-foreground mt-0.5">
                    Nivel {infoUsuario.nivel} · {infoUsuario.amigosOnline} {infoUsuario.amigosOnline === 1 ? 'amigo' : 'amigos'} en línea
                  </span>
                </div>
                <Avatar className="w-7 h-7">
                  <AvatarImage src={infoUsuario.avatar_url || ""} alt={`@${infoUsuario.nombre}`} />
                  <AvatarFallback className="bg-secondary text-secondary-foreground text-xs font-bold">
                    {infoUsuario.iniciales}
                  </AvatarFallback>
                </Avatar>
              </>
            ) : (
              // Placeholder mientras carga
              <div className="flex items-center gap-3">
                <div className="flex flex-col hidden sm:flex space-y-1">
                  <div className="h-3 w-16 bg-muted rounded animate-pulse"></div>
                  <div className="h-2 w-24 bg-muted rounded animate-pulse"></div>
                </div>
                <div className="w-7 h-7 bg-muted rounded-full animate-pulse"></div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Navegación móvil: barra con scroll horizontal bajo la cabecera */}
      <nav aria-label="Navegación móvil" className="md:hidden flex items-center gap-1 overflow-x-auto px-4 pb-3 -mt-1 text-sm font-medium text-muted-foreground [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {navLinks.map((link) => {
          const isActive = pathname === link.href;
          return (
            <Link
              key={link.name}
              href={link.href}
              className={`shrink-0 px-3 py-1.5 rounded-full transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-purple-100 text-purple-700 font-bold'
                  : 'hover:text-primary'
              }`}
            >
              {link.name}
            </Link>
          );
        })}
      </nav>

      {isProfileOpen && (
        <MenuDesplegableUsuario onClose={() => setIsProfileOpen(false)} />
      )}
    </header>
  );
}