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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      notifications: {
        Row: {
          id: string
          recipient_id: string
          actor_id: string | null
          type: string
          related_day_index: number | null
          metadata: Json
          event_key: string
          is_read: boolean
          read_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          recipient_id: string
          actor_id?: string | null
          type: string
          related_day_index?: number | null
          metadata?: Json
          event_key: string
          is_read?: boolean
          read_at?: string | null
          created_at?: string
        }
        Update: { is_read?: boolean; read_at?: string | null }
        Relationships: []
      }
      friendships: {
        Row: {
          created_at: string
          friend_id: string
          status: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          friend_id: string
          status?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          friend_id?: string
          status?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_friendships_friend"
            columns: ["friend_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_friendships_user"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      invites: {
        Row: {
          accepted_at: string | null
          created_at: string | null
          expires_at: string | null
          id: string
          invite_code: string
          invitee_id: string | null
          inviter_id: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string | null
          expires_at?: string | null
          id?: string
          invite_code: string
          invitee_id?: string | null
          inviter_id: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string | null
          expires_at?: string | null
          id?: string
          invite_code?: string
          invitee_id?: string | null
          inviter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invites_invitee_id_fkey"
            columns: ["invitee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invites_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      one_verse_likes: {
        Row: {
          author_id: string
          created_at: string
          day_index: number
          id: string
          liker_id: string
        }
        Insert: {
          author_id: string
          created_at?: string
          day_index: number
          id?: string
          liker_id: string
        }
        Update: {
          author_id?: string
          created_at?: string
          day_index?: number
          id?: string
          liker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_one_verse_likes_author"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_one_verse_likes_liker"
            columns: ["liker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          id: string
          name: string | null
          nickname: string | null
        }
        Insert: {
          avatar_url?: string | null
          id: string
          name?: string | null
          nickname?: string | null
        }
        Update: {
          avatar_url?: string | null
          id?: string
          name?: string | null
          nickname?: string | null
        }
        Relationships: []
      }
      reading_records: {
        Row: {
          completed_at: string | null
          day_index: number
          selection_id: string | null
          one_verse: Json | null
          read_date: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          day_index: number
          selection_id?: string | null
          one_verse?: Json | null
          read_date: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          day_index?: number
          selection_id?: string | null
          one_verse?: Json | null
          read_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_reading_records_user"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reading_settings: {
        Row: {
          journey_id: string | null
          created_at: string
          start_date: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          start_date: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          start_date?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_reading_settings_user"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      friend_one_verses: {
        Args: { p_authors: string[] }
        Returns: { user_id: string; day_index: number; read_date: string; completed_at: string; reference: string | null; displayText: string | null; rawText: string | null }[]
      }
      reading_journeys: { Args: { p_owner: string }; Returns: Json }
      reading_journey_detail: { Args: { p_owner: string; p_id: string | null }; Returns: Json }
      start_reading_journey: { Args: { p_owner: string; p_expected: string | null; p_start: string | null }; Returns: string }
      delete_reading_archive: { Args: { p_owner: string; p_id: string }; Returns: boolean }
      write_journey_verse: { Args: { p_owner: string; p_journey: string; p_day: number; p_action: string; p_verse: Json; p_expected: Json }; Returns: boolean }
      admin_complete_one_verse_record: { Args: { p_user_id: string; p_day_index: number; p_expected_read_date: string; p_expected_completed_at: string | null; p_request_id: string; p_completed_at?: string | null }; Returns: Json }
      admin_update_reading_record_date: { Args: { p_user_id: string; p_day_index: number; p_read_date: string; p_completed_at: string | null; p_expected_read_date: string; p_expected_completed_at: string | null; p_request_id: string }; Returns: Json }
      admin_summary: { Args: never; Returns: Json }
      admin_search_users: { Args: { p_page?: number; p_page_size?: number; p_query?: string }; Returns: Json }
      admin_user_detail: { Args: { p_user_id: string }; Returns: Json }
      admin_search_notifications: { Args: { p_actor_id?: string | null; p_day_index?: number | null; p_from?: string | null; p_is_read?: boolean | null; p_page?: number; p_page_size?: number; p_recipient_id?: string | null; p_to?: string | null; p_type?: string | null }; Returns: Json }
      admin_data_checks: { Args: { p_limit?: number }; Returns: Json }
      save_final_one_verse: { Args: { p_day_index: number; p_one_verse: Json }; Returns: boolean }
      save_one_verse_progress: {
        Args: { p_owner: string; p_day: number; p_target: Json; p_kind: string; p_value: Json; p_base: string | null }
        Returns: Json
      }
      set_one_verse_selection: { Args: { p_day_index: number; p_one_verse: Json | null; p_expected: Json | null }; Returns: boolean }
      mark_notifications_read: { Args: { p_id?: string; p_before?: string }; Returns: undefined }
      accept_invite: { Args: { p_invite_id: string }; Returns: boolean }
      create_invite: { Args: never; Returns: string }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
