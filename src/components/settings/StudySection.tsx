'use client'

import { useEffect, useState } from 'react'
import { Switch } from '@/components/ui/switch'

type StudyPrefs = {
  sound: boolean
  concentration: boolean
}

const DEFAULTS: StudyPrefs = { sound: true, concentration: false }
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