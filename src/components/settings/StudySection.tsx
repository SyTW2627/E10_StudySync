'use client'

import { useEffect, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { Slider } from '@/components/ui/slider'

type StudyPrefs = {
  sound: boolean
  music: boolean
  musicVolume: number
  concentration: boolean
}

const DEFAULTS: StudyPrefs = { sound: true, music: true, musicVolume: 60, concentration: false }
const STORAGE_KEY = 'studysync_study_prefs'

function loadPrefs(): StudyPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS
  } catch { return DEFAULTS }
}

export default function StudySection() {
  const [prefs, setPrefs] = useState<StudyPrefs>(DEFAULTS)

  useEffect(() => { setPrefs(loadPrefs()) }, [])

  function update<K extends keyof StudyPrefs>(key: K, value: StudyPrefs[K]) {
    const next = { ...prefs, [key]: value }
    setPrefs(next)
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)) } catch {}
  }

  return (
    <div className="rounded-2xl bg-card border border-border p-5 sm:p-6 h-full">
      <h2 className="text-lg font-semibold mb-5">Estudio y Pomodoro</h2>

      <div className="space-y-5">
        {/* Sonido */}
        <Row
          label="Sonido al terminar cada bloque"
          description="Una campanita suave al pasar de estudio a descanso."
          checked={prefs.sound}
          onCheckedChange={(v) => update('sound', v)}
        />

        {/* Música */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium">Música de fondo al entrar</p>
            <p className="text-xs text-muted-foreground mt-0.5">Se reproduce la lista de la sala.</p>
            {prefs.music && (
              <div className="flex items-center gap-3 mt-3">
                <Volume2 className="h-4 w-4 text-muted-foreground shrink-0" />
                <Slider
                  value={prefs.musicVolume}
                  onValueChange={(v) => update('musicVolume', v)}
                  className="flex-1"
                />
                <span className="text-xs text-muted-foreground w-10 text-right tabular-nums">
                  {prefs.musicVolume} %
                </span>
              </div>
            )}
          </div>
          <Switch checked={prefs.music} onCheckedChange={(v) => update('music', v)} />
        </div>

        {/* Concentración */}
        <Row
          label="Modo concentración"
          description="Oculta el chat mientras dura un bloque de estudio."
          checked={prefs.concentration}
          onCheckedChange={(v) => update('concentration', v)}
        />
      </div>
    </div>
  )
}

function Row({
  label, description, checked, onCheckedChange,
}: {
  label: string
  description: string
  checked: boolean
  onCheckedChange: (v: boolean) => void
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  )
}