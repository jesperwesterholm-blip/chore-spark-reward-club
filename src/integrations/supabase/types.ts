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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      availability: {
        Row: {
          created_at: string
          end_time: string
          id: string
          start_time: string
          status: string
          user_id: string
          weekday: number
        }
        Insert: {
          created_at?: string
          end_time: string
          id?: string
          start_time: string
          status?: string
          user_id: string
          weekday: number
        }
        Update: {
          created_at?: string
          end_time?: string
          id?: string
          start_time?: string
          status?: string
          user_id?: string
          weekday?: number
        }
        Relationships: []
      }
      chore_completions: {
        Row: {
          chore_id: string | null
          chore_name: string
          completed_at: string
          id: string
          points: number
          reminder_at: string | null
          reminder_done_at: string | null
          reminder_label: string | null
          undone_at: string | null
          user_id: string
        }
        Insert: {
          chore_id?: string | null
          chore_name: string
          completed_at?: string
          id?: string
          points: number
          reminder_at?: string | null
          reminder_done_at?: string | null
          reminder_label?: string | null
          undone_at?: string | null
          user_id: string
        }
        Update: {
          chore_id?: string | null
          chore_name?: string
          completed_at?: string
          id?: string
          points?: number
          reminder_at?: string | null
          reminder_done_at?: string | null
          reminder_label?: string | null
          undone_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chore_completions_chore_id_fkey"
            columns: ["chore_id"]
            isOneToOne: false
            referencedRelation: "chores"
            referencedColumns: ["id"]
          },
        ]
      }
      chores: {
        Row: {
          archived: boolean
          created_at: string
          cycle_minutes: number | null
          due_date: string | null
          follow_up: string | null
          frequency_days: number | null
          id: string
          last_completed_at: string | null
          minutes: number
          name: string
          one_off: boolean
          points: number
          user_id: string
        }
        Insert: {
          archived?: boolean
          created_at?: string
          cycle_minutes?: number | null
          due_date?: string | null
          follow_up?: string | null
          frequency_days?: number | null
          id?: string
          last_completed_at?: string | null
          minutes?: number
          name: string
          one_off?: boolean
          points?: number
          user_id: string
        }
        Update: {
          archived?: boolean
          created_at?: string
          cycle_minutes?: number | null
          due_date?: string | null
          follow_up?: string | null
          frequency_days?: number | null
          id?: string
          last_completed_at?: string | null
          minutes?: number
          name?: string
          one_off?: boolean
          points?: number
          user_id?: string
        }
        Relationships: []
      }
      household_profiles: {
        Row: {
          adult_count: number | null
          child_count: number | null
          created_at: string
          current_status: string | null
          home_type: string
          kids: Json
          notes: string | null
          people_count: number
          pets: Json
          return_home_at: string | null
          room_details: Json
          rooms: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          adult_count?: number | null
          child_count?: number | null
          created_at?: string
          current_status?: string | null
          home_type?: string
          kids?: Json
          notes?: string | null
          people_count?: number
          pets?: Json
          return_home_at?: string | null
          room_details?: Json
          rooms?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          adult_count?: number | null
          child_count?: number | null
          created_at?: string
          current_status?: string | null
          home_type?: string
          kids?: Json
          notes?: string | null
          people_count?: number
          pets?: Json
          return_home_at?: string | null
          room_details?: Json
          rooms?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      redemptions: {
        Row: {
          cost: number
          id: string
          redeemed_at: string
          reward_id: string | null
          reward_name: string
          user_id: string
        }
        Insert: {
          cost: number
          id?: string
          redeemed_at?: string
          reward_id?: string | null
          reward_name: string
          user_id: string
        }
        Update: {
          cost?: number
          id?: string
          redeemed_at?: string
          reward_id?: string | null
          reward_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "redemptions_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "rewards"
            referencedColumns: ["id"]
          },
        ]
      }
      rewards: {
        Row: {
          cost: number
          created_at: string
          id: string
          is_default: boolean
          name: string
          user_id: string
        }
        Insert: {
          cost: number
          created_at?: string
          id?: string
          is_default?: boolean
          name: string
          user_id: string
        }
        Update: {
          cost?: number
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      complete_chore: { Args: { _chore_id: string }; Returns: number }
      finish_chore_reminder: {
        Args: { _completion_id: string }
        Returns: undefined
      }
      point_balance: { Args: never; Returns: number }
      redeem_reward: { Args: { _reward_id: string }; Returns: number }
      seed_household: { Args: never; Returns: undefined }
      undo_chore: {
        Args: { _chore_id: string; _completed_at: string }
        Returns: number
      }
    }
    Enums: {
      [_ in never]: never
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
  public: {
    Enums: {},
  },
} as const
