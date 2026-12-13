'use client'

import Header from '@/components/dashboard/Header'
import SettingsSidebar from '@/components/settings/SettingsSidebar'
import AccountSection from '@/components/settings/AccountSection'
import StudySection from '@/components/settings/StudySection'
import NotificationsSection from '@/components/settings/NotificationsSection'
import PrivacySection from '@/components/settings/PrivacySection'
import AppearanceSection from '@/components/settings/AppearanceSection'

export type Grado = { id: number; nombre: string }
export type Perfil = {
  id: string
  nombre: string
  avatar_url: string | null
  rol: string
  grado_id: number | null
  curso: number | null
  profesor_verificado: boolean
  minutos_totales: number
  puntos_experiencia: number
  musica_url: string | null
}

type Props = { profile: Perfil; email: string; grados: Grado[] }

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export default function SettingsClient({ profile, email, grados }: Props) {
  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        <h1 className="text-2xl sm:text-3xl font-bold mb-1">Ajustes</h1>
        <p className="text-muted-foreground mb-6 sm:mb-8">
          Gestiona tu cuenta y cómo estudias en StudySync.
        </p>

        <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 lg:items-start">
          <SettingsSidebar onNavigate={scrollToSection} />

          <div className="order-1 lg:order-none flex-1 min-w-0 space-y-6">
            <section id="account">
              <AccountSection profile={profile} email={email} grados={grados} />
            </section>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <section id="study">
                <StudySection />
              </section>
              <section id="notifications">
                <NotificationsSection />
              </section>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <section id="privacy">
                <PrivacySection />
              </section>
              <section id="appearance">
                <AppearanceSection />
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}