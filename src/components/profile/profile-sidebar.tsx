'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { GraduationCap, Calendar, Pencil, X, Check, LogOut } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { FriendsModal, type AmigoModal } from './FriendsModal';

export type ProfileData = {
  id: string;
  nombre: string;
  handle: string;
  avatar_url: string | null;
  grado_id: number;
  grados: { nombre: string } | null;
  curso: number | null;
  miembro_desde: string;
  stats: { horas: number; pomodoros: number; amigos: number };
  amigos_preview: AmigoModal[];
  amigos_todos:   AmigoModal[];
};

export type ProfileMock = ProfileData;

interface ProfileSidebarProps {
  profile: ProfileData;
}

export function ProfileSidebar({ profile }: ProfileSidebarProps) {
  const router = useRouter();

  const [editing,     setEditing]     = useState(false);
  const [nombre,      setNombre]      = useState(profile.nombre);
  const [saving,      setSaving]      = useState(false);
  const [modalAmigos, setModalAmigos] = useState(false);

  const initials = nombre.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);

  function handleCancel() {
    setNombre(profile.nombre);
    setEditing(false);
  }

  async function handleSave() {
    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase
      .from('perfiles')
      .update({ nombre })
      .eq('id', profile.id);

    if (error) console.error('Error al guardar perfil:', error.message);
    else router.refresh();

    setSaving(false);
    setEditing(false);
  }

  async function handleCerrarSesion() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/');
  }

  const amigosExtra = profile.stats.amigos - profile.amigos_preview.length;

  return (
    <>
      <aside className="w-full lg:w-80 shrink-0 flex flex-col gap-4">
        <div className="bg-card rounded-xl shadow-sm overflow-hidden border border-border">
          {/* Banner — el gradiente es decorativo, se mantiene igual en ambos temas */}
          <div className="relative h-28 bg-gradient-to-br from-[#9b7ec8] to-[#824C71]">
            {!editing && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setEditing(true)}
                className="absolute bottom-3 right-3 bg-white/20 border-white/40 text-white hover:bg-white/30 hover:text-white backdrop-blur-sm text-xs h-7 px-2.5"
              >
                <Pencil className="h-3 w-3 mr-1" />
                Editar perfil
              </Button>
            )}
          </div>

          <div className="px-5 pb-5">
            {/* Avatar */}
            <div className="-mt-12 mb-3">
              <Avatar className="h-20 w-20 ring-4 ring-card shadow-sm">
                <AvatarImage src={profile.avatar_url ?? undefined} alt={nombre} />
                <AvatarFallback
                  className="text-xl font-semibold"
                  style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)' }}
                >
                  {initials}
                </AvatarFallback>
              </Avatar>
            </div>

            {/* Nombre */}
            {editing ? (
              <div className="mb-1">
                <Label className="text-xs text-muted-foreground mb-1 block">Nombre</Label>
                <Input
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  className="text-base font-semibold border-border focus-visible:ring-[var(--primary)] h-8"
                />
              </div>
            ) : (
              <h1 className="text-xl font-bold text-foreground leading-tight">{nombre}</h1>
            )}
            <p className="text-sm text-[var(--primary)] font-medium mb-4">@{profile.handle}</p>

            {/* Botones edición */}
            {editing && (
              <div className="flex gap-2 mb-4">
                <Button
                  variant="outline" size="sm" onClick={handleCancel} disabled={saving}
                  className="flex-1 border-border text-foreground hover:bg-muted/50 h-8"
                >
                  <X className="h-3.5 w-3.5 mr-1" /> Cancelar
                </Button>
                <Button
                  size="sm" onClick={handleSave} disabled={saving}
                  className="flex-1 h-8"
                  style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)' }}
                >
                  <Check className="h-3.5 w-3.5 mr-1" />
                  {saving ? 'Guardando…' : 'Guardar'}
                </Button>
              </div>
            )}

            {/* Metadatos */}
            <div className="flex flex-col gap-2 mb-5">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <GraduationCap className="h-4 w-4 text-[var(--primary)] shrink-0" />
                <span>
                  {profile.grados?.nombre ?? 'Sin grado asignado'}
                  {profile.curso ? ` · ${profile.curso}º curso` : ''}
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="h-4 w-4 text-[var(--primary)] shrink-0" />
                <span>En StudySync desde {profile.miembro_desde}</span>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-2 mb-5">
              <StatTile value={`${profile.stats.horas}h`}          label="estudiadas" />
              <StatTile value={profile.stats.pomodoros.toString()}  label="pomodoros" />
              <StatTile value={profile.stats.amigos.toString()}     label="amigos" />
            </div>

            {/* Sección amigos */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-semibold text-foreground">
                  Amigos · {profile.stats.amigos}
                </span>
                <button
                  onClick={() => setModalAmigos(true)}
                  className="text-xs text-[var(--primary)] hover:underline font-medium"
                >
                  Ver todos →
                </button>
              </div>
              <div className="flex items-center gap-2">
                {profile.amigos_preview.map((amigo) => {
                  const ini = amigo.nombre.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
                  return (
                    <Avatar key={amigo.id} className="h-9 w-9 ring-2 ring-card">
                      <AvatarImage src={amigo.avatar_url ?? undefined} alt={amigo.nombre} />
                      <AvatarFallback
                        className="text-xs font-semibold text-white"
                        style={{ backgroundColor: amigo.color }}
                      >
                        {ini}
                      </AvatarFallback>
                    </Avatar>
                  );
                })}
                {amigosExtra > 0 && (
                  <button
                    onClick={() => setModalAmigos(true)}
                    className="h-9 w-9 rounded-full bg-muted flex items-center justify-center ring-2 ring-card hover:bg-muted/80 transition-colors"
                  >
                    <span className="text-xs font-semibold text-foreground">+{amigosExtra}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
        <button
          onClick={handleCerrarSesion}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-destructive/30 text-destructive text-sm font-medium hover:bg-destructive/10 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Cerrar sesión
        </button>
      </aside>

      {modalAmigos && (
        <FriendsModal amigos={profile.amigos_todos} onClose={() => setModalAmigos(false)} />
      )}
    </>
  );
}

function StatTile({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col items-center bg-background rounded-lg py-2.5 px-1 border border-border">
      <span className="text-base font-bold text-foreground">{value}</span>
      <span className="text-[10px] text-muted-foreground mt-0.5 text-center leading-tight">{label}</span>
    </div>
  );
}
