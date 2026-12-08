export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      amistades: {
        Row: {
          created_at: string
          estado: Database["public"]["Enums"]["estado_amistad"]
          id: string
          receptor_id: string
          solicitante_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estado?: Database["public"]["Enums"]["estado_amistad"]
          id?: string
          receptor_id: string
          solicitante_id: string
        }
        Update: {
          created_at?: string
          estado?: Database["public"]["Enums"]["estado_amistad"]
          id?: string
          receptor_id?: string
          solicitante_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "amistades_receptor_id_fkey"
            columns: ["receptor_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "amistades_solicitante_id_fkey"
            columns: ["solicitante_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
        ]
      }
      asignaturas: {
        Row: {
          codigo: string
          created_at: string
          grado_id: number
          id: number
          nombre: string
          url_guia: string | null
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          grado_id: number
          id?: never
          nombre: string
          url_guia?: string | null
        }
        Update: {
          codigo?: string
          created_at?: string
          grado_id?: number
          id?: never
          nombre?: string
          url_guia?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "asignaturas_grado_id_fkey"
            columns: ["grado_id"]
            isOneToOne: false
            referencedRelation: "grados"
            referencedColumns: ["id"]
          },
        ]
      }
      favoritos_asignaturas: {
        Row: {
          asignatura_id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          asignatura_id: number
          user_id: string
        }
        Update: {
          asignatura_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favoritos_asignaturas_asignatura_id_fkey"
            columns: ["asignatura_id"]
            isOneToOne: false
            referencedRelation: "asignaturas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favoritos_asignaturas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
        ]
      }
      favoritos_salas: {
        Row: {
          created_at: string
          perfil_id: string
          sala_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          perfil_id: string
          sala_id: string
        }
        Update: {
          created_at?: string
          perfil_id?: string
          sala_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favoritos_salas_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favoritos_salas_sala_id_fkey"
            columns: ["sala_id"]
            isOneToOne: false
            referencedRelation: "salas"
            referencedColumns: ["id"]
          },
        ]
      }
      ficheros: {
        Row: {
          created_at: string
          id: string
          nombre: string
          sala_id: string
          subido_por: string
          tamano: number
          tipo_mime: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nombre?: string
          sala_id: string
          subido_por: string
          tamano?: number
          tipo_mime?: string
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          nombre?: string
          sala_id?: string
          subido_por?: string
          tamano?: number
          tipo_mime?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "ficheros_sala_id_fkey"
            columns: ["sala_id"]
            isOneToOne: false
            referencedRelation: "salas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ficheros_subido_por_fkey"
            columns: ["subido_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
        ]
      }
      grados: {
        Row: {
          created_at: string
          id: number
          nombre: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          nombre: string
        }
        Update: {
          created_at?: string
          id?: never
          nombre?: string
        }
        Relationships: []
      }
      logros: {
        Row: {
          cantidad_requerida: number
          codigo: string
          descripcion: string
          icono: string | null
          id: number
          nombre: string
          tipo_metrica: string
          xp_recompensa: number
        }
        ComputedFields: never
        Insert: {
          cantidad_requerida: number
          codigo: string
          descripcion: string
          icono?: string | null
          id?: never
          nombre: string
          tipo_metrica?: string
          xp_recompensa?: number
        }
        Update: {
          cantidad_requerida?: number
          codigo?: string
          descripcion?: string
          icono?: string | null
          id?: never
          nombre?: string
          tipo_metrica?: string
          xp_recompensa?: number
        }
        Relationships: []
      }
      mensajes: {
        Row: {
          autor_id: string
          contenido: string
          created_at: string
          id: string
          sala_id: string
        }
        ComputedFields: never
        Insert: {
          autor_id: string
          contenido: string
          created_at?: string
          id?: string
          sala_id: string
        }
        Update: {
          autor_id?: string
          contenido?: string
          created_at?: string
          id?: string
          sala_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mensajes_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensajes_sala_id_fkey"
            columns: ["sala_id"]
            isOneToOne: false
            referencedRelation: "salas"
            referencedColumns: ["id"]
          },
        ]
      }
      notificaciones: {
        Row: {
          created_at: string
          id: string
          leida: boolean
          payload: NonNullable<Json>
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          leida?: boolean
          payload?: NonNullable<Json>
          tipo: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          leida?: boolean
          payload?: NonNullable<Json>
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notificaciones_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
        ]
      }
      participantes: {
        Row: {
          joined_at: string
          perfil_id: string
          rol: Database["public"]["Enums"]["rol_sala"]
          sala_id: string
        }
        ComputedFields: never
        Insert: {
          joined_at?: string
          perfil_id: string
          rol?: Database["public"]["Enums"]["rol_sala"]
          sala_id: string
        }
        Update: {
          joined_at?: string
          perfil_id?: string
          rol?: Database["public"]["Enums"]["rol_sala"]
          sala_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "participantes_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "participantes_sala_id_fkey"
            columns: ["sala_id"]
            isOneToOne: false
            referencedRelation: "salas"
            referencedColumns: ["id"]
          },
        ]
      }
      perfiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          curso: number | null
          grado_id: number | null
          id: string
          minutos_totales: number
          musica_url: string | null
          nombre: string
          profesor_verificado: boolean
          puntos_experiencia: number
          rol: Database["public"]["Enums"]["rol_usuario"]
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          curso?: number | null
          grado_id?: number | null
          id: string
          minutos_totales?: number
          musica_url?: string | null
          nombre: string
          profesor_verificado?: boolean
          puntos_experiencia?: number
          rol?: Database["public"]["Enums"]["rol_usuario"]
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          curso?: number | null
          grado_id?: number | null
          id?: string
          minutos_totales?: number
          musica_url?: string | null
          nombre?: string
          profesor_verificado?: boolean
          puntos_experiencia?: number
          rol?: Database["public"]["Enums"]["rol_usuario"]
        }
        Relationships: [
          {
            foreignKeyName: "perfiles_grado_id_fkey"
            columns: ["grado_id"]
            isOneToOne: false
            referencedRelation: "grados"
            referencedColumns: ["id"]
          },
        ]
      }
      pizarras: {
        Row: {
          estado_dibujo: NonNullable<Json>
          id: string
          sala_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          estado_dibujo?: NonNullable<Json>
          id?: string
          sala_id: string
          updated_at?: string
        }
        Update: {
          estado_dibujo?: NonNullable<Json>
          id?: string
          sala_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pizarras_sala_id_fkey"
            columns: ["sala_id"]
            isOneToOne: true
            referencedRelation: "salas"
            referencedColumns: ["id"]
          },
        ]
      }
      pomodoro: {
        Row: {
          ciclo: number
          en_marcha: boolean
          fase: Database["public"]["Enums"]["fase_pomodoro"]
          inicio_ts: string | null
          minutos_descanso_corto: number
          minutos_descanso_largo: number
          minutos_estudio: number
          sala_id: string
          segundos_transcurridos: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ciclo?: number
          en_marcha?: boolean
          fase?: Database["public"]["Enums"]["fase_pomodoro"]
          inicio_ts?: string | null
          minutos_descanso_corto?: number
          minutos_descanso_largo?: number
          minutos_estudio?: number
          sala_id: string
          segundos_transcurridos?: number
          updated_at?: string
        }
        Update: {
          ciclo?: number
          en_marcha?: boolean
          fase?: Database["public"]["Enums"]["fase_pomodoro"]
          inicio_ts?: string | null
          minutos_descanso_corto?: number
          minutos_descanso_largo?: number
          minutos_estudio?: number
          sala_id?: string
          segundos_transcurridos?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pomodoro_sala_id_fkey"
            columns: ["sala_id"]
            isOneToOne: true
            referencedRelation: "salas"
            referencedColumns: ["id"]
          },
        ]
      }
      salas: {
        Row: {
          activa: boolean
          asignatura_id: number
          codigo_acceso: string | null
          created_at: string
          creator_id: string
          descripcion: string | null
          estado: Database["public"]["Enums"]["modo_estudio"]
          id: string
          limite_usuarios: number
          nombre: string
          password_hash: string | null
          tipo: Database["public"]["Enums"]["tipo_sala"]
          verificada: boolean
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          asignatura_id: number
          codigo_acceso?: string | null
          created_at?: string
          creator_id: string
          descripcion?: string | null
          estado?: Database["public"]["Enums"]["modo_estudio"]
          id?: string
          limite_usuarios: number
          nombre: string
          password_hash?: string | null
          tipo?: Database["public"]["Enums"]["tipo_sala"]
          verificada?: boolean
        }
        Update: {
          activa?: boolean
          asignatura_id?: number
          codigo_acceso?: string | null
          created_at?: string
          creator_id?: string
          descripcion?: string | null
          estado?: Database["public"]["Enums"]["modo_estudio"]
          id?: string
          limite_usuarios?: number
          nombre?: string
          password_hash?: string | null
          tipo?: Database["public"]["Enums"]["tipo_sala"]
          verificada?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "salas_asignatura_id_fkey"
            columns: ["asignatura_id"]
            isOneToOne: false
            referencedRelation: "asignaturas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "salas_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sesiones: {
        Row: {
          entrada: string
          id: string
          last_heartbeat: string | null
          minutos: number | null
          sala_id: string | null
          salida: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          entrada?: string
          id?: string
          last_heartbeat?: string | null
          minutos?: number | null
          sala_id?: string | null
          salida?: string | null
          user_id: string
        }
        Update: {
          entrada?: string
          id?: string
          last_heartbeat?: string | null
          minutos?: number | null
          sala_id?: string | null
          salida?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sesiones_sala_id_fkey"
            columns: ["sala_id"]
            isOneToOne: false
            referencedRelation: "salas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sesiones_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitudes_profesor: {
        Row: {
          created_at: string
          estado: Database["public"]["Enums"]["estado_solicitud"]
          id: string
          revisado_por: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estado?: Database["public"]["Enums"]["estado_solicitud"]
          id?: string
          revisado_por?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          estado?: Database["public"]["Enums"]["estado_solicitud"]
          id?: string
          revisado_por?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitudes_profesor_revisado_por_fkey"
            columns: ["revisado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_profesor_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
        ]
      }
      usuario_logros: {
        Row: {
          logro_id: number
          obtenido_en: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          logro_id: number
          obtenido_en?: string
          user_id: string
        }
        Update: {
          logro_id?: number
          obtenido_en?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "usuario_logros_logro_id_fkey"
            columns: ["logro_id"]
            isOneToOne: false
            referencedRelation: "logros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usuario_logros_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _expulsar_participante_interno: {
        Args: { p_sala_id: string; p_usuario_id: string }
        Returns: undefined
      }
      aprobar_solicitud_profesor: {
        Args: { p_solicitud_id: string }
        Returns: undefined
      }
      configurar_pomodoro: {
        Args: {
          p_minutos_descanso_corto: number
          p_minutos_descanso_largo: number
          p_minutos_estudio: number
          p_sala_id: string
        }
        Returns: undefined
      }
      crear_sala: {
        Args: {
          p_asignatura_id: number
          p_descripcion: string
          p_limite_usuarios: number
          p_nombre: string
          p_password?: string
          p_pomodoro_descanso_corto?: number
          p_pomodoro_descanso_largo?: number
          p_pomodoro_estudio?: number
          p_tipo: string
        }
        Returns: string
      }
      es_admin_app: { Args: never; Returns: boolean }
      es_admin_sala: { Args: { p_sala_id: string }; Returns: boolean }
      es_participante: { Args: { p_sala_id: string }; Returns: boolean }
      estado_amigos: {
        Args: never
        Returns: {
          amigo_id: string
          en_linea: boolean
          nombre_sala: string | null
          ultima_actividad: string | null
        }[]
      }
      finalizar_sesion_sala: { Args: { p_sesion_id: string }; Returns: Json }
      iniciar_pomodoro: { Args: { p_sala_id: string }; Returns: undefined }
      iniciar_sesion_sala: {
        Args: { p_sala_id: string }
        Returns: {
          entrada: string
          id: string
        }[]
      }
      latido_sesion: { Args: { p_sesion_id: string }; Returns: boolean }
      limpiar_sesiones_inactivas: {
        Args: { p_timeout_minutos?: number }
        Returns: Json
      }
      pausar_pomodoro: { Args: { p_sala_id: string }; Returns: undefined }
      rechazar_solicitud_profesor: {
        Args: { p_solicitud_id: string }
        Returns: undefined
      }
      salir_sala: { Args: { p_sala_id: string }; Returns: string }
      saltar_fase_pomodoro: { Args: { p_sala_id: string }; Returns: undefined }
      unirse_sala: {
        Args: { p_password?: string; p_sala_id: string }
        Returns: undefined
      }
      unirse_sala_por_codigo: { Args: { p_codigo: string }; Returns: Json }
    }
    Enums: {
      estado_amistad: "pendiente" | "aceptada" | "rechazada"
      estado_solicitud: "pendiente" | "aprobada" | "rechazada"
      fase_pomodoro: "estudio" | "descanso_corto" | "descanso_largo"
      modo_estudio: "comun" | "individual"
      rol_sala: "admin" | "miembro"
      rol_usuario: "alumno" | "profesor" | "admin"
      tipo_sala: "publica" | "privada"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      estado_amistad: ["pendiente", "aceptada", "rechazada"],
      estado_solicitud: ["pendiente", "aprobada", "rechazada"],
      fase_pomodoro: ["estudio", "descanso_corto", "descanso_largo"],
      modo_estudio: ["comun", "individual"],
      rol_sala: ["admin", "miembro"],
      rol_usuario: ["alumno", "profesor", "admin"],
      tipo_sala: ["publica", "privada"],
    },
  },
} as const
