'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { CheckCircle2, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { updateAccountSettings } from '@/lib/settings/settings-actions'
import type { Grado, Perfil } from '@/components/settings/SettingsClient'

const CURSOS = ['1º', '2º', '3º', '4º']

type Props = { profile: Perfil; email: string; grados: Grado[] }

export default function AccountSection({ profile, email, grados }: Props) {
  const initial = {
    nombre: profile.nombre ?? '',
    gradoNombre: grados.find((g) => g.id === profile.grado_id)?.nombre ?? '',
    curso: profile.curso ? `${profile.curso}º` : '',
  }

  const [nombre, setNombre] = useState(initial.nombre)
  const [gradoNombre, setGradoNombre] = useState(initial.gradoNombre)
  const [curso, setCurso] = useState(initial.curso)
  const [isPending, startTransition] = useTransition()

  const isDirty =
    nombre !== initial.nombre ||
    gradoNombre !== initial.gradoNombre ||
    curso !== initial.curso

  function handleCancel() {
    setNombre(initial.nombre)
    setGradoNombre(initial.gradoNombre)
    setCurso(initial.curso)
  }

  function handleSave() {
    const gradoId = grados.find((g) => g.nombre === gradoNombre)?.id ?? null
    const cursoNum = curso ? parseInt(curso) : null

    startTransition(async () => {
      const result = await updateAccountSettings({
        nombre,
        grado_id: gradoId,
        curso: cursoNum,
      })
      if (result.error) toast.error(result.error)
      else toast.success('Cambios guardados correctamente')
    })
  }

  return (
    <div className="rounded-2xl bg-card border border-border p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h2 className="text-lg font-semibold">Cuenta</h2>
        <div className="flex gap-2">
          {isDirty && (
            <Button variant="outline" onClick={handleCancel} disabled={isPending}>
              Cancelar
            </Button>
          )}
          <Button onClick={handleSave} disabled={isPending || !isDirty}>
            {isPending ? 'Guardando…' : 'Guardar cambios'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {/* Nombre */}
        <div className="space-y-1.5">
          <Label htmlFor="nombre">Nombre de usuario</Label>
          <Input
            id="nombre"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Tu nombre de usuario"
          />
        </div>

        {/* Email */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Label htmlFor="email">Correo institucional</Label>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
              <CheckCircle2 className="h-3 w-3" />
              Verificado
            </span>
          </div>
          <div className="relative">
            <Input id="email" value={email} disabled className="pr-9 opacity-60" />
            <Lock className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          </div>
        </div>

        {/* Grado */}
        <div className="space-y-1.5">
          <Label>Grado</Label>
          <Select value={gradoNombre} onValueChange={(v) => setGradoNombre(v ?? '')}>
            <SelectTrigger>
              <SelectValue placeholder="Selecciona tu grado" />
            </SelectTrigger>
            <SelectContent className="min-w-[min(320px,calc(100vw-2rem))]">
              {grados.map((g) => (
                <SelectItem key={g.id} value={g.nombre}>
                  {g.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Curso */}
        <div className="space-y-1.5">
          <Label>Curso</Label>
          <Select value={curso} onValueChange={(v) => setCurso(v ?? '')}>
            <SelectTrigger>
              <SelectValue placeholder="Selecciona tu curso" />
            </SelectTrigger>
            <SelectContent>
              {CURSOS.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  )
}