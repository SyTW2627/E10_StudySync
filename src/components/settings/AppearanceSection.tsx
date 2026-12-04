'use client'

import { useEffect, useState } from 'react'
import { Monitor, Sun, Moon } from 'lucide-react'
import { cn } from '@/lib/utils'

type Theme = 'system' | 'light' | 'dark'

const STORAGE_KEY = 'studysync_theme'

const THEMES: { value: Theme; label: string; icon: React.ElementType }[] = [
  { value: 'system', label: 'Sistema',  icon: Monitor },
  { value: 'light',  label: 'Claro',    icon: Sun },
  { value: 'dark',   label: 'Oscuro',   icon: Moon },
]

function applyTheme(theme: Theme) {
  const root = document.documentElement

  if (theme === 'dark') {
    root.classList.add('dark')
  } else if (theme === 'light') {
    root.classList.remove('dark')
  } else {
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
  }
}

export default function AppearanceSection() {
  const [theme, setTheme] = useState<Theme>('system')

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY) as Theme | null
      if (stored) { setTheme(stored); applyTheme(stored) }
    } catch {}
  }, [])

  function handleTheme(value: Theme) {
    setTheme(value)
    applyTheme(value)
    try { localStorage.setItem(STORAGE_KEY, value) } catch {}
  }

  return (
    <div className="rounded-2xl bg-card border border-border p-5 sm:p-6 h-full">
      <h2 className="text-lg font-semibold mb-5">Apariencia</h2>

      <div className="space-y-5">
        <div>
          <p className="text-sm font-medium mb-1">Tema</p>
          <p className="text-xs text-muted-foreground mb-3">
            Elige cómo se ve StudySync en tu dispositivo.
          </p>

          {/* Selector de tema */}
          <div className="grid grid-cols-3 gap-3">
            {THEMES.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                onClick={() => handleTheme(value)}
                className={cn(
                  'flex flex-col items-center gap-2 rounded-xl border-2 p-3 sm:p-4 text-sm font-medium transition-colors',
                  theme === value
                    ? 'border-accent bg-accent/10 text-accent'
                    : 'border-border bg-background text-muted-foreground hover:border-accent/40 hover:text-foreground',
                )}
              >
                <Icon className="h-5 w-5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Vista previa */}
        <div>
          <p className="text-sm font-medium mb-2">Vista previa</p>
          <div className="rounded-xl border border-border overflow-hidden">
            <div className="bg-primary px-4 py-2 flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-white/40" />
              <div className="h-2 w-16 rounded-full bg-white/40" />
            </div>
            <div className="bg-background p-4 space-y-2">
              <div className="h-3 w-3/4 rounded-full bg-foreground/10" />
              <div className="h-3 w-1/2 rounded-full bg-foreground/10" />
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-accent/15 px-3 py-1.5">
                <div className="h-2 w-2 rounded-full bg-accent" />
                <div className="h-2 w-12 rounded-full bg-accent/60" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}