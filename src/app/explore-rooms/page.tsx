"use client";

import { useState, useEffect } from "react";
import { Search, BookOpen, Loader2 } from "lucide-react";
import Header from "@/components/dashboard/Header";
import { TarjetaSala, getPom, getCount } from "@/components/salas/RoomCard";
import type { SalaExplorar } from "@/components/salas/RoomCard";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";

type FiltroChip = "todas" | "mi_grado" | "libres" | "estudiando" | "descanso";
type Orden = "activas" | "recientes" | "nombre" | "plazas";

const ORDEN_LABELS: Record<Orden, string> = {
  activas:   "Más activas",
  plazas:    "Más plazas libres",
  recientes: "Más recientes",
  nombre:    "Nombre A → Z",
};

const CHIPS: { id: FiltroChip; label: string }[] = [
  { id: "todas",      label: "Todas" },
  { id: "mi_grado",   label: "Mi grado" },
  { id: "libres",     label: "Con plazas libres" },
  { id: "estudiando", label: "Estudiando ahora" },
  { id: "descanso",   label: "En descanso" },
];

export default function ExplorarSalasPage() {
  const [salas, setSalas] = useState<SalaExplorar[]>([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [filtroChip, setFiltroChip] = useState<FiltroChip>("todas");
  const [asignaturaId, setAsignaturaId] = useState<number>(0);
  const [orden, setOrden] = useState<Orden>("activas");
  const [gradoUsuario, setGradoUsuario] = useState<number | null>(null);
  const [asignaturasGrado, setAsignaturasGrado] = useState<{ id: number; nombre: string }[]>([]);
  const [totalEstudiantes, setTotalEstudiantes] = useState(0);
  const [, setTick] = useState(0);

  useEffect(() => {
    async function fetchData() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();

      if (user) {
        const { data: perfil } = await supabase
          .from("perfiles")
          .select("grado_id")
          .eq("id", user.id)
          .maybeSingle();

        if (perfil?.grado_id) {
          setGradoUsuario(perfil.grado_id);

          const { data: asigs } = await supabase
            .from("asignaturas")
            .select("id, nombre")
            .eq("grado_id", perfil.grado_id)
            .order("nombre");

          if (asigs) setAsignaturasGrado(asigs);
        }
      }

      const { data: salasData } = await supabase
        .from("salas")
        .select(`
          id, nombre, descripcion, tipo, limite_usuarios, verificada, activa, asignatura_id,
          asignaturas (
            id, nombre, codigo, grado_id,
            grados (id, nombre)
          ),
          participantes (count),
          pomodoro (
            fase, en_marcha, inicio_ts, segundos_transcurridos,
            minutos_estudio, minutos_descanso_corto, minutos_descanso_largo
          )
        `)
        .eq("activa", true)
        .eq("tipo", "publica")
        .order("created_at", { ascending: false });

      if (salasData) setSalas(salasData as unknown as SalaExplorar[]);

      const { count } = await supabase
        .from("sesiones")
        .select("*", { count: "exact", head: true })
        .is("salida", null)
        .not("sala_id", "is", null);

      setTotalEstudiantes(count ?? 0);
      setLoading(false);
    }

    fetchData();
  }, []);

  // Timer para re-renderizar los contadores del Pomodoro cada segundo
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const salasFiltradas = salas
    .filter((sala) => {
      if (busqueda) {
        const q = busqueda.toLowerCase();
        const ok =
          sala.nombre.toLowerCase().includes(q) ||
          (sala.descripcion?.toLowerCase().includes(q) ?? false) ||
          sala.asignaturas.nombre.toLowerCase().includes(q) ||
          sala.asignaturas.codigo.toLowerCase().includes(q);
        if (!ok) return false;
      }

      if (asignaturaId !== 0 && sala.asignatura_id !== asignaturaId) return false;

      if (filtroChip === "mi_grado")
        return sala.asignaturas.grado_id === gradoUsuario;
      if (filtroChip === "libres")
        return getCount(sala) < sala.limite_usuarios;
      if (filtroChip === "estudiando") {
        const llena = getCount(sala) >= sala.limite_usuarios;
        const pom = getPom(sala);
        return !llena && (!pom || pom.fase === "estudio");
      }
      if (filtroChip === "descanso") {
        const f = getPom(sala)?.fase;
        return f === "descanso_corto" || f === "descanso_largo";
      }
      return true;
    })
    .sort((a, b) => {
      switch (orden) {
        case "activas":
          return getCount(b) - getCount(a);
        case "plazas":
          return (b.limite_usuarios - getCount(b)) - (a.limite_usuarios - getCount(a));
        case "recientes":
          return 0;
        case "nombre":
          return a.nombre.localeCompare(b.nombre, "es");
      }
    });

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Header />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 lg:px-8 py-6">
        {/* Título */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">Explorar salas</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {salas.length} salas abiertas ahora mismo en la ULL ·{" "}
            {totalEstudiantes} estudiantes conectados
          </p>
        </div>

        {/* Búsqueda */}
        <div className="flex gap-3 mb-5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              placeholder="Busca por asignatura, tema o nombre de sala"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-border bg-card text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <button className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors whitespace-nowrap">
            Unirse con código
          </button>
        </div>

        {/* Filtros */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          {/* Chips de estado */}
          {CHIPS.map((chip) => (
            <button
              key={chip.id}
              onClick={() => setFiltroChip(chip.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors border ${
                filtroChip === chip.id
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-transparent text-muted-foreground border-border hover:bg-muted"
              }`}
            >
              {chip.label}
            </button>
          ))}

          <div className="w-px h-5 bg-border mx-1" />

          {/* Selector de asignatura (solo si el usuario tiene grado) */}
          {asignaturasGrado.length > 0 && (
            <Select
              value={String(asignaturaId)}
              onValueChange={(v) => setAsignaturaId(Number(v))}
            >
              <SelectTrigger className="px-3.5 py-1.5 rounded-full text-xs font-medium border border-border bg-card text-foreground hover:bg-muted transition-colors whitespace-nowrap">
                <span className={asignaturaId === 0 ? "text-muted-foreground" : ""}>
                  {asignaturaId === 0
                    ? "Asignatura"
                    : (asignaturasGrado.find((a) => a.id === asignaturaId)?.nombre ?? "Asignatura")}
                </span>
              </SelectTrigger>
              <SelectContent className={"min-w-[260px]"}>
                <SelectItem value="0">Todas las asignaturas</SelectItem>
                {asignaturasGrado.map((a) => (
                  <SelectItem key={a.id} value={String(a.id)}>
                    {a.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {/* Selector de orden */}
          <Select value={orden} onValueChange={(v) => setOrden(v as Orden)}>
            <SelectTrigger className="px-3.5 py-1.5 rounded-full text-xs font-medium border border-border bg-card text-foreground hover:bg-muted transition-colors whitespace-nowrap">
              <span>{ORDEN_LABELS[orden]}</span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="activas">Más activas</SelectItem>
              <SelectItem value="plazas">Más plazas libres</SelectItem>
              <SelectItem value="recientes">Más recientes</SelectItem>
              <SelectItem value="nombre">Nombre A → Z</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Grid de salas */}
        {salasFiltradas.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <BookOpen className="w-12 h-12 text-muted-foreground/30 mb-3" />
            <p className="text-muted-foreground font-medium">No hay salas disponibles</p>
            <p className="text-xs text-muted-foreground/60 mt-1">
              Prueba con otros filtros o crea una nueva sala
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {salasFiltradas.map((sala) => (
              <TarjetaSala key={sala.id} sala={sala} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
