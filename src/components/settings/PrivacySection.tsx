'use client'

import { useEffect, useState } from 'react'
import { Switch } from '@/components/ui/switch'

type PrivacyPrefs = {
  publicProfile: boolean
  showOnlineStatus: boolean
  showStudyHistory: boolean
  allowFriendRequests: boolean
}

const DEFAULTS: PrivacyPrefs = {
  publicProfile: true,
  showOnlineStatus: true,
  showStudyHistory: true,
  allowFriendRequests: true,
}
const STORAGE_KEY = 'studysync_privacy_prefs'

function loadPrefs(): PrivacyPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS
  } catch { return DEFAULTS }
}

const ITEMS: { key: keyof PrivacyPrefs; label: string; description: string }[] = [
  {
    key: 'publicProfile',
    label: 'Perfil público',
    description: 'Otros usuarios pueden ver tu perfil y estadísticas.',
  },
  {
    key: 'showOnlineStatus',
    label: 'Mostrar estado en línea',
    description: 'Tus amigos verán cuándo estás conectado.',
  },
  {
    key: 'showStudyHistory',
    label: 'Historial de estudio visible',
    description: 'Tus horas y rachas aparecen en tu perfil público.',
  },
  {
    key: 'allowFriendRequests',
    label: 'Permitir solicitudes de amistad',
    description: 'Cualquier usuario puede enviarte una solicitud.',
  },
]

export default function PrivacySection() {
  const [prefs, setPrefs] = useState<PrivacyPrefs>(DEFAULTS)

  useEffect(() => { setPrefs(loadPrefs()) }, [])

  function toggle(key: keyof PrivacyPrefs) {
    const next = { ...prefs, [key]: !prefs[key] }
    setPrefs(next)
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)) } catch {}
  }

  return (
    <div className="rounded-2xl bg-card border border-border p-5 sm:p-6 h-full">
      <h2 className="text-lg font-semibold mb-5">Privacidad</h2>

      <div className="space-y-5">
        {ITEMS.map(({ key, label, description }) => (
          <div key={key} className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium">{label}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
            </div>
            <Switch checked={prefs[key]} onCheckedChange={() => toggle(key)} />
          </div>
        ))}
      </div>
    </div>
  )
}