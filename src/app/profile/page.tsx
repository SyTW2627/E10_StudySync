// Supabase: para cuando se conecte a BD
// import { createServerClient } from "@supabase/ssr"
// import { cookies } from "next/headers"
// import { redirect } from "next/navigation"
// import type { Database } from "@/types/database"
// import type { ProfileConGrado } from "@/types/domain"

import Header from "@/components/dashboard/Header"
import { ProfileSidebar } from "@/components/profile/profile-sidebar"
import { ProfileContent } from "@/components/profile/profile-content"
import type { ActividadDia, HoraAsignatura, Logro, HeatmapStats } from "@/components/profile/profile-content"
import type { ProfileMock } from "@/components/profile/profile-sidebar"

export const metadata = {
  title: "Mi perfil — StudySync",
}

/** Para el maquetado: Genera 16 semanas de actividad de estudio simulada */
function generarActividad(): ActividadDia[] {
  const hoy = new Date()
  const dias: ActividadDia[] = []
  for (let i = 111; i >= 0; i--) {
    const fecha = new Date(hoy)
    fecha.setDate(hoy.getDate() - i)
    const dow = fecha.getDay()
    let minutos = 0
    if (dow !== 0) {
      const rand = Math.sin(i * 7.3 + 2.1) * 0.5 + 0.5
      if (rand > 0.3) {
        minutos = Math.floor(rand * 150) 
      }
    }
    dias.push({
      fecha: fecha.toISOString().slice(0, 10),
      minutos,
    })
  }
  return dias
}

export default async function ProfilePage() {
  // Supabase: obtener usuario autenticado
  // const cookieStore = cookies()
  // const supabase = createServerClient<Database>(
  //   process.env.NEXT_PUBLIC_SUPABASE_URL!,
  //   process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  //   { cookies: { getAll: () => cookieStore.getAll() } }
  // )
  //
  // const {
  //   data: { user },
  // } = await supabase.auth.getUser()
  //
  // if (!user) redirect("/login")

  // Supabase: fetch del perfil con join al grado
  // const { data: profile, error } = await supabase
  //   .from("perfiles")
  //   .select(`
  //     id,
  //     nombre,
  //     bio,
  //     avatar_url,
  //     grado_id,
  //     grados ( nombre, curso )
  //   `)
  //   .eq("id", user.id)
  //   .single<PerfilConGrado>()
  //
  // if (error || !profile) redirect("/login")

  // Supabase: fetch de actividad (últimas 16 semanas)
  // const { data: actividadRaw } = await supabase
  //   .from("sesiones")
  //   .select("entrada, salida, minutos")
  //   .eq("user_id", user.id)
  //   .gte("fecha", hace16Semanas)
  //   .order("fecha", { ascending: true })

  // Supabase: fetch de logros
  // const { data: logros } = await supabase
  //   .from("usuario_logros")
  //   .select("logro_id, desbloqueado_en, logros ( nombre, descripcion, icono )")
  //   .eq("user_id", user.id)
  //   .order("desbloqueado_en", { ascending: false })

  // Datos de maquetado
  const profile: ProfileMock = {
    id: "mock-uuid-1234",
    nombre: "Pablo Pérez",
    handle: "pabloph",
    bio: "Estudiante apasionado por el desarrollo web y los sistemas distribuidos. Me gusta colaborar y aprender en equipo.",
    avatar_url: null,
    grado_id: 1,
    grados: { nombre: "Grado en Ingeniería Informática", curso: 3 },
    miembro_desde: "septiembre de 2026",
    stats: { horas: 86, pomodoros: 142, amigos: 18 },
    amigos_preview: [
      { id: "a1", nombre: "Lucía Torres",   avatar_url: null, color: "#7c6fcd" },
      { id: "a2", nombre: "Mario Sánchez",  avatar_url: null, color: "#4a7c59" },
      { id: "a3", nombre: "Elena Ramos",    avatar_url: null, color: "#c9622f" },
      { id: "a4", nombre: "Javier Molina",  avatar_url: null, color: "#2a7fab" },
    ],
  }

  const actividad: ActividadDia[] = generarActividad()

  const horasAsignatura: HoraAsignatura[] = [
    { nombre: "Bases de Datos",        horas: 28, color: "#824C71" },
    { nombre: "Matemática Discreta",   horas: 22, color: "#9b7ec8" },
    { nombre: "Cálculo I",             horas: 18, color: "#a98dd3" },
    { nombre: "Programación",          horas: 12, color: "#c9b8e8" },
    { nombre: "Otras",                 horas:  6, color: "#eeeaf8" },
  ]

  const logros: Logro[] = [
    {
      id: "l1",
      icono: "flame",
      nombre: "Racha de 7 días",
      descripcion: "Estudia 7 días seguidos",
      fecha: "14 oct 2026",
      desbloqueado: true,
    },
    {
      id: "l2",
      icono: "sunrise",
      nombre: "Madrugador",
      descripcion: "Completa una sesión antes de las 8h",
      fecha: "10 oct 2026",
      desbloqueado: true,
    },
    {
      id: "l3",
      icono: "zap",
      nombre: "50 pomodoros",
      descripcion: "Acumula 50 sesiones Pomodoro",
      fecha: "5 oct 2026",
      desbloqueado: true,
    },
    {
      id: "l4",
      icono: "crown",
      nombre: "Sociable",
      descripcion: "Añade 10 amigos",
      fecha: "",
      desbloqueado: false,
    },
    {
      id: "l5",
      icono: "moon",
      nombre: "Bibliófilo",
      descripcion: "Registra 100h de estudio",
      fecha: "",
      desbloqueado: false,
    },
  ]

  const heatmapStats: HeatmapStats = {
    mejor_dia: "Jueves · 2,4h",
    franja_favorita: "17–19h",
    racha_maxima: 9,
  }

  return (
    <main className="min-h-screen bg-background">
      <Header />
      <div className="max-w-6xl mx-auto px-6 py-6">
        <div className="flex gap-5 items-start">
          <ProfileSidebar profile={profile} />
          <ProfileContent
            actividad={actividad}
            horas_asignatura={horasAsignatura}
            logros={logros}
            heatmap_stats={heatmapStats}
          />
        </div>
      </div>
    </main>
  )
}
