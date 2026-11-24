'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { User, Clock, Bell, Shield, Paintbrush, LogOut, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

const NAV_ITEMS = [
  { id: 'account',       label: 'Cuenta',              icon: User },
  { id: 'study',         label: 'Estudio y Pomodoro',  icon: Clock },
  { id: 'notifications', label: 'Notificaciones',      icon: Bell },
  { id: 'privacy',       label: 'Privacidad',          icon: Shield },
  { id: 'appearance',    label: 'Apariencia',          icon: Paintbrush },
]

type Props = { onNavigate: (id: string) => void }

export default function SettingsSidebar({ onNavigate }: Props) {
  const router = useRouter()
  const [active, setActive] = useState('account')
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)

  async function handleSignOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  function handleNav(id: string) {
    setActive(id)
    onNavigate(id)
  }

  return (
    <>
      <aside className="w-64 shrink-0 sticky top-24 self-start">
        <nav className="space-y-0.5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => handleNav(id)}
              className={cn(
                'flex items-center gap-3 w-full px-4 py-2.5 rounded-lg text-sm font-medium transition-colors text-left',
                active === id
                  ? 'bg-accent/15 text-accent'
                  : 'text-foreground hover:bg-muted',
              )}
            >
              <Icon
                className={cn('h-4 w-4', active === id ? 'text-accent' : 'text-muted-foreground')}
              />
              {label}
            </button>
          ))}

          <button
            onClick={handleSignOut}
            className="flex items-center gap-3 w-full px-4 py-2.5 rounded-lg text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors text-left mt-1"
          >
            <LogOut className="h-4 w-4" />
            Cerrar sesión
          </button>
        </nav>

        {/* Eliminar cuenta */}
        <div className="mt-5 rounded-xl border-2 border-dashed border-destructive/40 p-4">
          <p className="text-xs font-semibold text-destructive mb-1">Eliminar cuenta</p>
          <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
            Se borrarán tu historial, tus logros y las salas que hayas creado.
          </p>
          <button
            onClick={() => setShowDeleteDialog(true)}
            className="flex items-center gap-1.5 text-xs font-medium text-destructive hover:underline"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Eliminar cuenta
          </button>
        </div>
      </aside>

      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Eliminar tu cuenta?</DialogTitle>
            <DialogDescription>
              Esta acción es permanente e irreversible. Se eliminarán tu historial de estudio,
              logros y todas las salas que hayas creado.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
              Cancelar
            </Button>
            <Button variant="destructive">
              Sí, eliminar mi cuenta
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}