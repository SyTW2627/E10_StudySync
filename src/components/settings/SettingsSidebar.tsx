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
      <aside className="contents lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-24 lg:self-start">
        <nav className="flex gap-1 overflow-x-auto -mx-4 px-4 sm:-mx-6 sm:px-6 pb-1 lg:block lg:overflow-visible lg:mx-0 lg:px-0 lg:pb-0 lg:space-y-0.5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => handleNav(id)}
              className={cn(
                'flex items-center gap-2 lg:gap-3 shrink-0 whitespace-nowrap lg:w-full px-3 lg:px-4 py-2 lg:py-2.5 rounded-lg text-sm font-medium transition-colors text-left',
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
            className="flex items-center gap-2 lg:gap-3 shrink-0 whitespace-nowrap lg:w-full px-3 lg:px-4 py-2 lg:py-2.5 rounded-lg text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors text-left lg:mt-1"
          >
            <LogOut className="h-4 w-4" />
            Cerrar sesión
          </button>
        </nav>

        {/* Eliminar cuenta */}
        <div className="order-2 lg:order-none lg:mt-5 rounded-xl border-2 border-dashed border-destructive/40 p-4">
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