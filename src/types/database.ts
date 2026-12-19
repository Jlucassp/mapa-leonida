export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      admins: {
        Row: {
          criado_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          user_id: string
        }
        Update: {
          criado_em?: string
          user_id?: string
        }
        Relationships: []
      }
      categorias: {
        Row: {
          cor: string
          icone: string
          id: string
          nome: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          cor: string
          icone: string
          id: string
          nome: string
          ordem?: number
        }
        Update: {
          cor?: string
          icone?: string
          id?: string
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      classes: {
        Row: {
          categoria_id: string
          grupo: string | null
          icone: string | null
          id: string
          nome: string
          ordem: number
          pai_id: string | null
        }
        ComputedFields: never
        Insert: {
          categoria_id: string
          grupo?: string | null
          icone?: string | null
          id: string
          nome: string
          ordem?: number
          pai_id?: string | null
        }
        Update: {
          categoria_id?: string
          grupo?: string | null
          icone?: string | null
          id?: string
          nome?: string
          ordem?: number
          pai_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'classes_categoria_id_fkey'
            columns: ['categoria_id']
            isOneToOne: false
            referencedRelation: 'categorias'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'classes_pai_da_mesma_categoria'
            columns: ['categoria_id', 'pai_id']
            isOneToOne: false
            referencedRelation: 'classes'
            referencedColumns: ['categoria_id', 'id']
          },
        ]
      }
      encontrados: {
        Row: {
          criado_em: string
          local_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          local_id: string
          user_id?: string
        }
        Update: {
          criado_em?: string
          local_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'encontrados_local_id_fkey'
            columns: ['local_id']
            isOneToOne: false
            referencedRelation: 'locais'
            referencedColumns: ['id']
          },
        ]
      }
      etapas: {
        Row: {
          criado_em: string
          local_id: string
          ordem: number
          sequencia_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          local_id: string
          ordem: number
          sequencia_id: string
        }
        Update: {
          criado_em?: string
          local_id?: string
          ordem?: number
          sequencia_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'etapas_local_id_fkey'
            columns: ['local_id']
            isOneToOne: false
            referencedRelation: 'locais'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'etapas_sequencia_id_fkey'
            columns: ['sequencia_id']
            isOneToOne: false
            referencedRelation: 'sequencias'
            referencedColumns: ['id']
          },
        ]
      }
      locais: {
        Row: {
          area: Json | null
          atualizado_em: string
          caracteristicas: NonNullable<Json>
          categoria_id: string
          classe_id: string | null
          criado_em: string
          detalhes: string | null
          id: string
          itens: string[]
          nome: string
          owner_id: string
          regiao: string | null
          status: string
          x: number | null
          y: number | null
        }
        ComputedFields: never
        Insert: {
          area?: Json | null
          atualizado_em?: string
          caracteristicas?: NonNullable<Json>
          categoria_id?: string
          classe_id?: string | null
          criado_em?: string
          detalhes?: string | null
          id?: string
          itens?: string[]
          nome: string
          owner_id?: string
          regiao?: string | null
          status?: string
          x?: number | null
          y?: number | null
        }
        Update: {
          area?: Json | null
          atualizado_em?: string
          caracteristicas?: NonNullable<Json>
          categoria_id?: string
          classe_id?: string | null
          criado_em?: string
          detalhes?: string | null
          id?: string
          itens?: string[]
          nome?: string
          owner_id?: string
          regiao?: string | null
          status?: string
          x?: number | null
          y?: number | null
        }
        Relationships: [
          {
            foreignKeyName: 'locais_categoria_id_fkey'
            columns: ['categoria_id']
            isOneToOne: false
            referencedRelation: 'categorias'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'locais_classe_do_tipo'
            columns: ['categoria_id', 'classe_id']
            isOneToOne: false
            referencedRelation: 'classes'
            referencedColumns: ['categoria_id', 'id']
          },
        ]
      }
      pautas: {
        Row: {
          atualizado_em: string
          local_id: string
          texto: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          local_id: string
          texto: string
        }
        Update: {
          atualizado_em?: string
          local_id?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: 'pautas_local_id_fkey'
            columns: ['local_id']
            isOneToOne: true
            referencedRelation: 'locais'
            referencedColumns: ['id']
          },
        ]
      }
      prints: {
        Row: {
          altura: number | null
          caminho: string
          criado_em: string
          id: string
          largura: number | null
          local_id: string
          ordem: number
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          altura?: number | null
          caminho: string
          criado_em?: string
          id?: string
          largura?: number | null
          local_id: string
          ordem?: number
          owner_id?: string
        }
        Update: {
          altura?: number | null
          caminho?: string
          criado_em?: string
          id?: string
          largura?: number | null
          local_id?: string
          ordem?: number
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'prints_local_id_fkey'
            columns: ['local_id']
            isOneToOne: false
            referencedRelation: 'locais'
            referencedColumns: ['id']
          },
        ]
      }
      prints_sugeridos: {
        Row: {
          altura: number | null
          autor_id: string
          caminho: string
          criado_em: string
          id: string
          largura: number | null
          ordem: number
          sugestao_id: string
        }
        ComputedFields: never
        Insert: {
          altura?: number | null
          autor_id?: string
          caminho: string
          criado_em?: string
          id?: string
          largura?: number | null
          ordem?: number
          sugestao_id: string
        }
        Update: {
          altura?: number | null
          autor_id?: string
          caminho?: string
          criado_em?: string
          id?: string
          largura?: number | null
          ordem?: number
          sugestao_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'prints_sugeridos_sugestao_id_fkey'
            columns: ['sugestao_id']
            isOneToOne: false
            referencedRelation: 'sugestoes'
            referencedColumns: ['id']
          },
        ]
      }
      sequencias: {
        Row: {
          atualizado_em: string
          criado_em: string
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          id?: string
          nome: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          id?: string
          nome?: string
        }
        Relationships: []
      }
      sobreposicoes: {
        Row: {
          atualizado_em: string
          chave: string
          local_id: string | null
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          chave?: string
          local_id?: string | null
          owner_id?: string
        }
        Update: {
          atualizado_em?: string
          chave?: string
          local_id?: string | null
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'sobreposicoes_local_id_fkey'
            columns: ['local_id']
            isOneToOne: false
            referencedRelation: 'locais'
            referencedColumns: ['id']
          },
        ]
      }
      sugestoes: {
        Row: {
          atualizado_em: string
          autor_id: string
          criado_em: string
          dados: Json | null
          id: string
          local_id: string | null
          situacao: string
          texto: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          autor_id?: string
          criado_em?: string
          dados?: Json | null
          id?: string
          local_id?: string | null
          situacao?: string
          texto?: string | null
          tipo: string
        }
        Update: {
          atualizado_em?: string
          autor_id?: string
          criado_em?: string
          dados?: Json | null
          id?: string
          local_id?: string | null
          situacao?: string
          texto?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: 'sugestoes_local_id_fkey'
            columns: ['local_id']
            isOneToOne: false
            referencedRelation: 'locais'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      area_valida: { Args: { area: Json }; Returns: boolean }
      caracteristicas_validas: { Args: { caracteristicas: Json }; Returns: boolean }
      eh_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      itens_validos: { Args: { itens: string[] }; Returns: boolean }
      local_na_live: { Args: { chave: string }; Returns: Json }
      nova_chave_da_live: { Args: Record<PropertyKey, never>; Returns: string }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
