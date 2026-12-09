'use client'

import { useEffect, useState } from 'react'
import { Switch } from '@/components/ui/switch'

type NotifPrefs = {
  friendRequests: boolean
  dailyReminder: boolean
}

const DEFAULTS: NotifPrefs = {
  friendRequests: true,
  dailyReminder: true,
}
const STORAGE_KEY = 'studysync_notif_prefs'

function loadPrefs(): NotifPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS
  } catch { return DEFAULTS }
}

const ITEMS: { key: keyof NotifPrefs; label: string; description: string }[] = [
  { key: 'friendRequests', label: 'Solicitudes de amistad', description: 'Cuando alguien quiera estudiar contigo.' },
  { key: 'dailyReminder',  label: 'Recordatorio diario',    description: 'Todos los días a las 17:00.' },
]

export default function NotificationsSection() {
  const [prefs, setPrefs] = useState<NotifPrefs>(DEFAULTS)

  useEffect(() => { setPrefs(loadPrefs()) }, [])

  function toggle(key: keyof NotifPrefs) {
    const next = { ...prefs, [key]: !prefs[key] }
    setPrefs(next)
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)) } catch {}
  }

  return (
    <div className="rounded-2xl bg-card border border-border p-5 sm:p-6 h-full">
      <h2 className="text-lg font-semibold mb-5">Notificaciones</h2>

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