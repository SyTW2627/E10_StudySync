import type { Database } from "./database";

// Enums
export type RolUsuario = Database["public"]["Enums"]["rol_usuario"]

export type EstadoSolicitud = Database["public"]["Enums"]["estado_solicitud"]

export type EstadoAmistad = Database["public"]["Enums"]["estado_amistad"]

export type TipoSala = Database["public"]["Enums"]["tipo_sala"]

export type ModoEstudio = Database["public"]["Enums"]["modo_estudio"]

export type RolSala = Database["public"]["Enums"]["rol_sala"]

export type FasePomodoro = Database["public"]["Enums"]["fase_pomodoro"]

// Tipos base
export type Grado              = Database["public"]["Tables"]["grados"]["Row"]
export type Asignatura         = Database["public"]["Tables"]["asignaturas"]["Row"]
export type Perfil             = Database["public"]["Tables"]["perfiles"]["Row"]
export type SolicitudProfesor  = Database["public"]["Tables"]["solicitudes_profesor"]["Row"]
export type Logro              = Database["public"]["Tables"]["logros"]["Row"]
export type UsuarioLogro       = Database["public"]["Tables"]["usuario_logros"]["Row"]
export type Amistad            = Database["public"]["Tables"]["amistades"]["Row"]
export type Notificacion       = Database["public"]["Tables"]["notificaciones"]["Row"]
export type FavoritoAsignatura = Database["public"]["Tables"]["favoritos_asignaturas"]["Row"]
export type Sala               = Database["public"]["Tables"]["salas"]["Row"]
export type FavoritoSala       = Database["public"]["Tables"]["favoritos_salas"]["Row"]
export type SalaPublica = Omit<Sala, "password_hash">
export type Participante       = Database["public"]["Tables"]["participantes"]["Row"]
export type Pomodoro           = Database["public"]["Tables"]["pomodoro"]["Row"]
export type Mensaje            = Database["public"]["Tables"]["mensajes"]["Row"]
export type Pizarra            = Database["public"]["Tables"]["pizarras"]["Row"]
export type Fichero            = Database["public"]["Tables"]["ficheros"]["Row"]
export type Sesion             = Database["public"]["Tables"]["sesiones"]["Row"]

// Ayudas para Insert / Update
export type PerfilInsert   = Database["public"]["Tables"]["perfiles"]["Insert"]
export type PerfilUpdate   = Database["public"]["Tables"]["perfiles"]["Update"]
export type SalaInsert     = Database["public"]["Tables"]["salas"]["Insert"]
export type SalaUpdate     = Database["public"]["Tables"]["salas"]["Update"]
export type MensajeInsert  = Database["public"]["Tables"]["mensajes"]["Insert"]
export type SesionInsert   = Database["public"]["Tables"]["sesiones"]["Insert"]
export type SesionUpdate   = Database["public"]["Tables"]["sesiones"]["Update"]

// Tipos para consultas frecuentes
/**
 * perfiles + grados — pantalla de perfil
 */
export type PerfilConGrado = Perfil & {
  grados: Grado | null
}
 
/** asignaturas + grados — selector de sala */
export type AsignaturaConGrado = Asignatura & {
  grados: Grado
}
 
/**
 * salas + asignatura — listado de salas
 */
export type SalaConAsignatura = SalaPublica & {
  asignaturas: AsignaturaConGrado
}
 
/** salas + asignatura + creador + nº participantes — tarjeta de sala */
export type SalaConDetalles = SalaConAsignatura & {
  perfiles: Pick<Perfil, "id" | "nombre" | "avatar_url">
  participantes: { count: number }[]
}
 
/**
 * participantes + perfil — lista de miembros en sala
 */
export type ParticipanteConPerfil = Participante & {
  perfiles: Pick<Perfil, "id" | "nombre" | "avatar_url" | "rol">
}
 
/** mensajes + autor — chat de sala */
export type MensajeConAutor = Mensaje & {
  perfiles: Pick<Perfil, "id" | "nombre" | "avatar_url">
}
 
/** logros con estado de desbloqueo para un usuario — perfil */
export type LogroConEstado = Logro & {
  desbloqueado: boolean
  obtenido_en: string | null
}
 
/** amistades con datos de ambos perfiles — lista de amigos */
export type AmistadConPerfiles = Amistad & {
  solicitante: Pick<Perfil, "id" | "nombre" | "avatar_url">
  receptor:    Pick<Perfil, "id" | "nombre" | "avatar_url">
}
 
/**
 * Valores válidos para notificaciones.tipo
 */
export type NotificacionTipo =
  | "solicitud_amistad"
  | "amistad_aceptada"
  | "invitacion_sala"
  | "logro_desbloqueado"
  | "solicitud_profesor_revisada"
  | "amigo_estudiando"
 
/**
 * Payload tipado de notificación — estructura del campo payload: Json
 */
export type NotificacionPayload = {
  solicitud_amistad:          { solicitante_id: string; nombre: string }
  amistad_aceptada:           { amigo_id: string; nombre: string }
  invitacion_sala:            { sala_id: string; nombre_sala: string; invitado_por: string }
  logro_desbloqueado:         { logro_id: number; nombre_logro: string; icono: string }
  solicitud_profesor_revisada:{ estado: EstadoSolicitud }
  amigo_estudiando:           { amigo_id: string; nombre: string; sala_id: string; nombre_sala: string; activa?: boolean }
}