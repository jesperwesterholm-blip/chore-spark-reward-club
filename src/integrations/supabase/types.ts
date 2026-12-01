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
      chore_assignments: {
        Row: {
          assigned_by: string
          assigned_to: string
          chore_id: string
          comment: string
          created_at: string
          household_id: string
          id: string
          photo_path: string | null
          points: number
          review_comment: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_at: string | null
        }
        Insert: {
          assigned_by: string
          assigned_to: string
          chore_id: string
          comment?: string
          created_at?: string
          household_id: string
          id?: string
          photo_path?: string | null
          points: number
          review_comment?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string | null
        }
        Update: {
          assigned_by?: string
          assigned_to?: string
          chore_id?: string
          comment?: string
          created_at?: string
          household_id?: string
          id?: string
          photo_path?: string | null
          points?: number
          review_comment?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chore_assignments_chore_id_fkey"
            columns: ["chore_id"]
            isOneToOne: false
            referencedRelation: "chores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_assignments_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      chore_comments: {
        Row: {
          author_name: string
          body: string
          chore_id: string
          created_at: string
          household_id: string
          id: string
          user_id: string
        }
        Insert: {
          author_name: string
          body: string
          chore_id: string
          created_at?: string
          household_id: string
          id?: string
          user_id: string
        }
        Update: {
          author_name?: string
          body?: string
          chore_id?: string
          created_at?: string
          household_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chore_comments_chore_id_fkey"
            columns: ["chore_id"]
            isOneToOne: false
            referencedRelation: "chores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_comments_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      chore_completions: {
        Row: {
          chore_id: string | null
          chore_name: string
          completed_at: string
          completed_by_name: string | null
          household_id: string | null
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
          completed_by_name?: string | null
          household_id?: string | null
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
          completed_by_name?: string | null
          household_id?: string | null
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
          {
            foreignKeyName: "chore_completions_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      chores: {
        Row: {
          archived: boolean
          claimed_at: string | null
          claimed_by: string | null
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
          claimed_at?: string | null
          claimed_by?: string | null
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
          claimed_at?: string | null
          claimed_by?: string | null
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
      family_profiles: {
        Row: {
          age: number | null
          created_at: string
          current_status: string | null
          display_name: string
          family_relation: string
          presence_override: boolean
          return_home_at: string | null
          user_id: string
        }
        Insert: {
          age?: number | null
          created_at?: string
          current_status?: string | null
          display_name?: string
          family_relation?: string
          presence_override?: boolean
          return_home_at?: string | null
          user_id: string
        }
        Update: {
          age?: number | null
          created_at?: string
          current_status?: string | null
          display_name?: string
          family_relation?: string
          presence_override?: boolean
          return_home_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      household_invites: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          household_id: string
          id: string
          role: string
          token: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at?: string
          household_id: string
          id?: string
          role: string
          token?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          household_id?: string
          id?: string
          role?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "household_invites_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      household_members: {
        Row: {
          household_id: string
          joined_at: string
          role: string
          user_id: string
        }
        Insert: {
          household_id: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          household_id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "household_members_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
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
      households: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name?: string
          owner_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
        }
        Relationships: []
      }
      notification_preferences: {
        Row: {
          banners: boolean
          browser_alerts: boolean
          chores: boolean
          redemptions: boolean
          reviews: boolean
          reward_proposals: boolean
          sound: boolean
          user_id: string
        }
        Insert: {
          banners?: boolean
          browser_alerts?: boolean
          chores?: boolean
          redemptions?: boolean
          reviews?: boolean
          reward_proposals?: boolean
          sound?: boolean
          user_id: string
        }
        Update: {
          banners?: boolean
          browser_alerts?: boolean
          chores?: boolean
          redemptions?: boolean
          reviews?: boolean
          reward_proposals?: boolean
          sound?: boolean
          user_id?: string
        }
        Relationships: []
      }
      planner_notifications: {
        Row: {
          actor_id: string | null
          area: string
          available_at: string
          category: string
          created_at: string
          entity_id: string
          event_key: string
          household_id: string
          id: string
          kind: string
          read_at: string | null
          subject: string
          user_id: string
        }
        Insert: {
          actor_id?: string | null
          area: string
          available_at?: string
          category: string
          created_at?: string
          entity_id: string
          event_key: string
          household_id: string
          id?: string
          kind: string
          read_at?: string | null
          subject: string
          user_id: string
        }
        Update: {
          actor_id?: string | null
          area?: string
          available_at?: string
          category?: string
          created_at?: string
          entity_id?: string
          event_key?: string
          household_id?: string
          id?: string
          kind?: string
          read_at?: string | null
          subject?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "planner_notifications_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      redemptions: {
        Row: {
          cost: number
          household_id: string | null
          id: string
          redeemed_at: string
          redeemed_by_name: string | null
          reward_id: string | null
          reward_name: string
          user_id: string
        }
        Insert: {
          cost: number
          household_id?: string | null
          id?: string
          redeemed_at?: string
          redeemed_by_name?: string | null
          reward_id?: string | null
          reward_name: string
          user_id: string
        }
        Update: {
          cost?: number
          household_id?: string | null
          id?: string
          redeemed_at?: string
          redeemed_by_name?: string | null
          reward_id?: string | null
          reward_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "redemptions_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redemptions_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "rewards"
            referencedColumns: ["id"]
          },
        ]
      }
      reward_proposals: {
        Row: {
          created_at: string
          final_cost: number | null
          household_id: string
          id: string
          name: string
          price_reason: string
          proposed_by: string
          reviewed_at: string | null
          reviewed_by: string | null
          reward_id: string | null
          status: string
          suggested_cost: number
        }
        Insert: {
          created_at?: string
          final_cost?: number | null
          household_id: string
          id?: string
          name: string
          price_reason?: string
          proposed_by: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          reward_id?: string | null
          status?: string
          suggested_cost: number
        }
        Update: {
          created_at?: string
          final_cost?: number | null
          household_id?: string
          id?: string
          name?: string
          price_reason?: string
          proposed_by?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          reward_id?: string | null
          status?: string
          suggested_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "reward_proposals_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reward_proposals_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "rewards"
            referencedColumns: ["id"]
          },
        ]
      }
      rewards: {
        Row: {
          archived: boolean
          beneficiary_id: string | null
          cost: number
          created_at: string
          id: string
          is_default: boolean
          name: string
          user_id: string
        }
        Insert: {
          archived?: boolean
          beneficiary_id?: string | null
          cost: number
          created_at?: string
          id?: string
          is_default?: boolean
          name: string
          user_id: string
        }
        Update: {
          archived?: boolean
          beneficiary_id?: string | null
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
      accept_household_invite: { Args: { _token: string }; Returns: undefined }
      assign_chore: {
        Args: { _chore_id: string; _user_id: string }
        Returns: string
      }
      cancel_chore_assignment: {
        Args: { _assignment_id: string }
        Returns: undefined
      }
      cancel_chore_reminder: {
        Args: { _completion_id: string }
        Returns: undefined
      }
      claim_chore: {
        Args: { _chore_id: string; _claim: boolean }
        Returns: undefined
      }
      comment_on_chore: {
        Args: { _body: string; _chore_id: string }
        Returns: undefined
      }
      complete_chore: { Args: { _chore_id: string }; Returns: number }
      create_household_invite: {
        Args: { _email: string; _role: string }
        Returns: string
      }
      enqueue_planner_notification: {
        Args: {
          _actor: string
          _area: string
          _at?: string
          _category: string
          _entity: string
          _household: string
          _key: string
          _kind: string
          _recipient: string
          _subject: string
        }
        Returns: undefined
      }
      finish_chore_reminder: {
        Args: { _completion_id: string }
        Returns: undefined
      }
      join_household: {
        Args: { _name: string; _relation: string; _token: string }
        Returns: undefined
      }
      mark_planner_notifications_read: {
        Args: { _ids: string[] }
        Returns: undefined
      }
      my_family_user_ids: { Args: never; Returns: string[] }
      my_household_id: { Args: never; Returns: string }
      my_household_owner: { Args: never; Returns: string }
      my_household_role: { Args: never; Returns: string }
      point_balance: { Args: never; Returns: number }
      redeem_reward: { Args: { _reward_id: string }; Returns: number }
      remove_chore_timer: { Args: { _chore_id: string }; Returns: undefined }
      review_chore: {
        Args: { _approve: boolean; _assignment_id: string; _comment?: string }
        Returns: number
      }
      review_reward_proposal: {
        Args: { _approve: boolean; _cost: number; _proposal_id: string }
        Returns: undefined
      }
      revoke_household_invite: {
        Args: { _invite_id: string }
        Returns: undefined
      }
      seed_household: { Args: never; Returns: undefined }
      set_member_role: {
        Args: { _role: string; _user_id: string }
        Returns: undefined
      }
      submit_chore: {
        Args: { _assignment_id: string; _comment: string; _photo_path?: string }
        Returns: undefined
      }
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
