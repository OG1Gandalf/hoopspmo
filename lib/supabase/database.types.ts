export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      active_timers: {
        Row: {
          user_id: string
          workspace_id: string
          task_id: string
          started_at: string
          created_at: string
          updated_at: string
        }
        Insert: {
          user_id: string
          workspace_id: string
          task_id: string
          started_at?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          user_id?: string
          workspace_id?: string
          task_id?: string
          started_at?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "active_timers_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "active_timers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "active_timers_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_log: {
        Row: {
          id: string
          workspace_id: string
          actor_id: string | null
          entity_type: string
          entity_id: string
          action: string
          changes: Json | null
          created_at: string
          task_id: string | null
        }
        Insert: {
          id?: string
          workspace_id: string
          actor_id?: string | null
          entity_type: string
          entity_id: string
          action: string
          changes?: Json | null
          created_at?: string
          task_id?: string | null
        }
        Update: {
          id?: string
          workspace_id?: string
          actor_id?: string | null
          entity_type?: string
          entity_id?: string
          action?: string
          changes?: Json | null
          created_at?: string
          task_id?: string | null
        }
        Relationships: []
      }
      attachments: {
        Row: {
          id: string
          workspace_id: string
          task_id: string
          uploaded_by: string | null
          file_name: string
          storage_path: string | null
          mime_type: string | null
          size_bytes: number | null
          link_url: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          task_id: string
          uploaded_by?: string | null
          file_name: string
          storage_path?: string | null
          mime_type?: string | null
          size_bytes?: number | null
          link_url?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          task_id?: string
          uploaded_by?: string | null
          file_name?: string
          storage_path?: string | null
          mime_type?: string | null
          size_bytes?: number | null
          link_url?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attachments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachments_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachments_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      badges: {
        Row: {
          id: string
          code: string
          name: string
          emoji: string
          description: string
        }
        Insert: {
          id?: string
          code: string
          name: string
          emoji: string
          description: string
        }
        Update: {
          id?: string
          code?: string
          name?: string
          emoji?: string
          description?: string
        }
        Relationships: []
      }
      clients: {
        Row: {
          id: string
          workspace_id: string
          name: string
          logo_url: string | null
          brand_color: string
          contact_name: string | null
          contact_phone: string | null
          contact_email: string | null
          instagram_handle: string | null
          notes: string | null
          is_archived: boolean
          deleted_at: string | null
          updated_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          name: string
          logo_url?: string | null
          brand_color?: string
          contact_name?: string | null
          contact_phone?: string | null
          contact_email?: string | null
          instagram_handle?: string | null
          notes?: string | null
          is_archived?: boolean
          deleted_at?: string | null
          updated_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          name?: string
          logo_url?: string | null
          brand_color?: string
          contact_name?: string | null
          contact_phone?: string | null
          contact_email?: string | null
          instagram_handle?: string | null
          notes?: string | null
          is_archived?: boolean
          deleted_at?: string | null
          updated_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clients_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_reactions: {
        Row: {
          comment_id: string
          user_id: string
          emoji: string
          workspace_id: string
          created_at: string
        }
        Insert: {
          comment_id: string
          user_id: string
          emoji: string
          workspace_id: string
          created_at?: string
        }
        Update: {
          comment_id?: string
          user_id?: string
          emoji?: string
          workspace_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_reactions_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_reactions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          id: string
          workspace_id: string
          task_id: string
          author_id: string
          body: Json
          edited_at: string | null
          deleted_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          task_id: string
          author_id: string
          body: Json
          edited_at?: string | null
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          task_id?: string
          author_id?: string
          body?: Json
          edited_at?: string | null
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      cycles: {
        Row: {
          id: string
          workspace_id: string
          name: string
          goal: string | null
          start_date: string
          end_date: string
          status: string
          completed_at: string | null
          deleted_at: string | null
          updated_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          name: string
          goal?: string | null
          start_date: string
          end_date: string
          status?: string
          completed_at?: string | null
          deleted_at?: string | null
          updated_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          name?: string
          goal?: string | null
          start_date?: string
          end_date?: string
          status?: string
          completed_at?: string | null
          deleted_at?: string | null
          updated_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cycles_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cycles_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_plan_items: {
        Row: {
          id: string
          workspace_id: string
          daily_plan_id: string
          task_id: string | null
          custom_title: string | null
          start_time: string | null
          end_time: string | null
          position: number
          is_done: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          daily_plan_id: string
          task_id?: string | null
          custom_title?: string | null
          start_time?: string | null
          end_time?: string | null
          position?: number
          is_done?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          daily_plan_id?: string
          task_id?: string | null
          custom_title?: string | null
          start_time?: string | null
          end_time?: string | null
          position?: number
          is_done?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_plan_items_daily_plan_id_fkey"
            columns: ["daily_plan_id"]
            isOneToOne: false
            referencedRelation: "daily_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_plan_items_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_plan_items_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_plans: {
        Row: {
          id: string
          workspace_id: string
          user_id: string
          date: string
          notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          user_id: string
          date: string
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          user_id?: string
          date?: string
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_plans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_plans_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      labels: {
        Row: {
          id: string
          workspace_id: string
          name: string
          color: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          name: string
          color?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          name?: string
          color?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "labels_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          id: string
          workspace_id: string
          user_id: string
          type: string
          title: string
          body: string | null
          link: string | null
          is_read: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          user_id: string
          type: string
          title: string
          body?: string | null
          link?: string | null
          is_read?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          user_id?: string
          type?: string
          title?: string
          body?: string | null
          link?: string | null
          is_read?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          id: string
          auth_user_id: string | null
          full_name: string
          avatar_url: string | null
          google_avatar_url: string | null
          email: string | null
          role_title: string | null
          emoji_status: string | null
          whatsapp_number: string | null
          phone_whatsapp: string | null
          bio: string | null
          timezone: string
          work_start: string
          work_end: string
          notification_prefs: Json
          xp: number
          current_streak: number
          longest_streak: number
          onboarding_completed_at: string | null
          welcome_email_sent_at: string | null
          onboarding_step: number
          last_seen_at: string | null
          terms_accepted_at: string | null
          deleted_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          auth_user_id?: string | null
          full_name: string
          avatar_url?: string | null
          google_avatar_url?: string | null
          email?: string | null
          role_title?: string | null
          emoji_status?: string | null
          whatsapp_number?: string | null
          phone_whatsapp?: string | null
          bio?: string | null
          timezone?: string
          work_start?: string
          work_end?: string
          notification_prefs?: Json
          xp?: number
          current_streak?: number
          longest_streak?: number
          onboarding_completed_at?: string | null
          welcome_email_sent_at?: string | null
          onboarding_step?: number
          last_seen_at?: string | null
          terms_accepted_at?: string | null
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          auth_user_id?: string | null
          full_name?: string
          avatar_url?: string | null
          google_avatar_url?: string | null
          email?: string | null
          role_title?: string | null
          emoji_status?: string | null
          whatsapp_number?: string | null
          phone_whatsapp?: string | null
          bio?: string | null
          timezone?: string
          work_start?: string
          work_end?: string
          notification_prefs?: Json
          xp?: number
          current_streak?: number
          longest_streak?: number
          onboarding_completed_at?: string | null
          welcome_email_sent_at?: string | null
          onboarding_step?: number
          last_seen_at?: string | null
          terms_accepted_at?: string | null
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_auth_user_id_fkey"
            columns: ["auth_user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          id: string
          workspace_id: string
          client_id: string | null
          name: string
          key: string
          description: string | null
          color: string
          emoji: string
          status: string
          start_date: string | null
          end_date: string | null
          task_counter: number
          deleted_at: string | null
          updated_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          client_id?: string | null
          name: string
          key: string
          description?: string | null
          color?: string
          emoji?: string
          status?: string
          start_date?: string | null
          end_date?: string | null
          task_counter?: number
          deleted_at?: string | null
          updated_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          client_id?: string | null
          name?: string
          key?: string
          description?: string | null
          color?: string
          emoji?: string
          status?: string
          start_date?: string | null
          end_date?: string | null
          task_counter?: number
          deleted_at?: string | null
          updated_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      standup_reactions: {
        Row: {
          standup_id: string
          user_id: string
          emoji: string
          workspace_id: string
          created_at: string
        }
        Insert: {
          standup_id: string
          user_id: string
          emoji: string
          workspace_id: string
          created_at?: string
        }
        Update: {
          standup_id?: string
          user_id?: string
          emoji?: string
          workspace_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "standup_reactions_standup_id_fkey"
            columns: ["standup_id"]
            isOneToOne: false
            referencedRelation: "standups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "standup_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "standup_reactions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      standups: {
        Row: {
          id: string
          workspace_id: string
          user_id: string
          date: string
          yesterday: string | null
          today: string | null
          blockers: string | null
          mood: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          user_id: string
          date: string
          yesterday?: string | null
          today?: string | null
          blockers?: string | null
          mood?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          user_id?: string
          date?: string
          yesterday?: string | null
          today?: string | null
          blockers?: string | null
          mood?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "standups_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "standups_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      subtasks: {
        Row: {
          id: string
          workspace_id: string
          task_id: string
          title: string
          is_done: boolean
          assignee_id: string | null
          position: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          task_id: string
          title: string
          is_done?: boolean
          assignee_id?: string | null
          position?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          task_id?: string
          title?: string
          is_done?: boolean
          assignee_id?: string | null
          position?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subtasks_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subtasks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subtasks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      task_dependencies: {
        Row: {
          task_id: string
          blocked_by_task_id: string
          workspace_id: string
          created_at: string
        }
        Insert: {
          task_id: string
          blocked_by_task_id: string
          workspace_id: string
          created_at?: string
        }
        Update: {
          task_id?: string
          blocked_by_task_id?: string
          workspace_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_dependencies_blocked_by_task_id_fkey"
            columns: ["blocked_by_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_dependencies_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_dependencies_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      task_labels: {
        Row: {
          task_id: string
          label_id: string
          workspace_id: string
          created_at: string
        }
        Insert: {
          task_id: string
          label_id: string
          workspace_id: string
          created_at?: string
        }
        Update: {
          task_id?: string
          label_id?: string
          workspace_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_labels_label_id_fkey"
            columns: ["label_id"]
            isOneToOne: false
            referencedRelation: "labels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_labels_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_labels_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      task_watchers: {
        Row: {
          task_id: string
          user_id: string
          workspace_id: string
          created_at: string
        }
        Insert: {
          task_id: string
          user_id: string
          workspace_id: string
          created_at?: string
        }
        Update: {
          task_id?: string
          user_id?: string
          workspace_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_watchers_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_watchers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_watchers_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          id: string
          workspace_id: string
          project_id: string
          number: number
          title: string
          description: Json | null
          type: string
          status_id: string
          priority: string
          assignee_id: string | null
          reporter_id: string | null
          cycle_id: string | null
          backlog_rank: string | null
          board_rank: string | null
          due_date: string | null
          publish_date: string | null
          platform: string | null
          estimate_minutes: number | null
          story_points: number | null
          parent_task_id: string | null
          completed_at: string | null
          deleted_at: string | null
          updated_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          project_id: string
          number: number
          title: string
          description?: Json | null
          type?: string
          status_id: string
          priority?: string
          assignee_id?: string | null
          reporter_id?: string | null
          cycle_id?: string | null
          backlog_rank?: string | null
          board_rank?: string | null
          due_date?: string | null
          publish_date?: string | null
          platform?: string | null
          estimate_minutes?: number | null
          story_points?: number | null
          parent_task_id?: string | null
          completed_at?: string | null
          deleted_at?: string | null
          updated_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          project_id?: string
          number?: number
          title?: string
          description?: Json | null
          type?: string
          status_id?: string
          priority?: string
          assignee_id?: string | null
          reporter_id?: string | null
          cycle_id?: string | null
          backlog_rank?: string | null
          board_rank?: string | null
          due_date?: string | null
          publish_date?: string | null
          platform?: string | null
          estimate_minutes?: number | null
          story_points?: number | null
          parent_task_id?: string | null
          completed_at?: string | null
          deleted_at?: string | null
          updated_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_cycle_id_fkey"
            columns: ["cycle_id"]
            isOneToOne: false
            referencedRelation: "cycles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_parent_task_id_fkey"
            columns: ["parent_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_status_id_fkey"
            columns: ["status_id"]
            isOneToOne: false
            referencedRelation: "board_columns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      time_logs: {
        Row: {
          id: string
          workspace_id: string
          task_id: string
          user_id: string
          date: string
          minutes: number
          note: string | null
          started_at: string | null
          ended_at: string | null
          source: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          task_id: string
          user_id: string
          date: string
          minutes: number
          note?: string | null
          started_at?: string | null
          ended_at?: string | null
          source?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          task_id?: string
          user_id?: string
          date?: string
          minutes?: number
          note?: string | null
          started_at?: string | null
          ended_at?: string | null
          source?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_logs_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_logs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      user_badges: {
        Row: {
          user_id: string
          badge_id: string
          earned_at: string
        }
        Insert: {
          user_id: string
          badge_id: string
          earned_at?: string
        }
        Update: {
          user_id?: string
          badge_id?: string
          earned_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      board_columns: {
        Row: {
          id: string
          workspace_id: string
          project_id: string
          name: string
          emoji: string | null
          color: string
          position: string
          category: string
          wip_limit: number | null
          shows_on_calendar: boolean
          is_archived: boolean
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          project_id: string
          name: string
          emoji?: string | null
          color?: string
          position: string
          category: string
          wip_limit?: number | null
          shows_on_calendar?: boolean
          is_archived?: boolean
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          project_id?: string
          name?: string
          emoji?: string | null
          color?: string
          position?: string
          category?: string
          wip_limit?: number | null
          shows_on_calendar?: boolean
          is_archived?: boolean
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "board_columns_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "board_columns_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      project_admins: {
        Row: {
          project_id: string
          user_id: string
          added_by: string | null
          created_at: string
        }
        Insert: {
          project_id: string
          user_id: string
          added_by?: string | null
          created_at?: string
        }
        Update: {
          project_id?: string
          user_id?: string
          added_by?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_admins_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_admins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      column_templates: {
        Row: {
          id: string
          workspace_id: string
          name: string
          description: string | null
          emoji: string | null
          columns: Json
          is_builtin: boolean
          is_default: boolean
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          workspace_id: string
          name: string
          description?: string | null
          emoji?: string | null
          columns?: Json
          is_builtin?: boolean
          is_default?: boolean
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          workspace_id?: string
          name?: string
          description?: string | null
          emoji?: string | null
          columns?: Json
          is_builtin?: boolean
          is_default?: boolean
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "column_templates_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      email_outbox: {
        Row: {
          id: string
          workspace_id: string | null
          to_profile_id: string | null
          to_email: string
          event_type: string
          subject: string
          html: string
          text: string
          status: string
          attempts: number
          last_error: string | null
          created_at: string
          sent_at: string | null
        }
        Insert: {
          id?: string
          workspace_id?: string | null
          to_profile_id?: string | null
          to_email: string
          event_type: string
          subject: string
          html: string
          text?: string
          status?: string
          attempts?: number
          last_error?: string | null
          created_at?: string
          sent_at?: string | null
        }
        Update: {
          id?: string
          workspace_id?: string | null
          to_profile_id?: string | null
          to_email?: string
          event_type?: string
          subject?: string
          html?: string
          text?: string
          status?: string
          attempts?: number
          last_error?: string | null
          created_at?: string
          sent_at?: string | null
        }
        Relationships: []
      }
      email_events: {
        Row: {
          id: string
          outbox_id: string | null
          provider_message_id: string | null
          event: string
          raw: Json | null
          created_at: string
        }
        Insert: {
          id?: string
          outbox_id?: string | null
          provider_message_id?: string | null
          event: string
          raw?: Json | null
          created_at?: string
        }
        Update: {
          id?: string
          outbox_id?: string | null
          provider_message_id?: string | null
          event?: string
          raw?: Json | null
          created_at?: string
        }
        Relationships: []
      }
      email_suppressions: {
        Row: {
          email: string
          reason: string
          created_at: string
        }
        Insert: {
          email: string
          reason: string
          created_at?: string
        }
        Update: {
          email?: string
          reason?: string
          created_at?: string
        }
        Relationships: []
      }
      workspace_invites: {
        Row: {
          id: string
          workspace_id: string
          email: string
          invited_by: string | null
          accepted_at: string | null
          created_at: string
          updated_at: string
          role: string
          token_hash: string | null
          expires_at: string | null
          revoked_at: string | null
          resend_count: number
          last_resent_at: string | null
        }
        Insert: {
          id?: string
          workspace_id: string
          email: string
          invited_by?: string | null
          accepted_at?: string | null
          created_at?: string
          updated_at?: string
          role?: string
          token_hash?: string | null
          expires_at?: string | null
          revoked_at?: string | null
          resend_count?: number
          last_resent_at?: string | null
        }
        Update: {
          id?: string
          workspace_id?: string
          email?: string
          invited_by?: string | null
          accepted_at?: string | null
          created_at?: string
          updated_at?: string
          role?: string
          token_hash?: string | null
          expires_at?: string | null
          revoked_at?: string | null
          resend_count?: number
          last_resent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workspace_invites_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_invites_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_members: {
        Row: {
          workspace_id: string
          user_id: string
          joined_at: string
          is_active: boolean
          role: string
        }
        Insert: {
          workspace_id: string
          user_id: string
          joined_at?: string
          is_active?: boolean
          role?: string
        }
        Update: {
          workspace_id?: string
          user_id?: string
          joined_at?: string
          is_active?: boolean
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          id: string
          name: string
          logo_url: string | null
          timezone: string
          week_starts_on: number
          settings: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          logo_url?: string | null
          timezone?: string
          week_starts_on?: number
          settings?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          logo_url?: string | null
          timezone?: string
          week_starts_on?: number
          settings?: Json
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      public_profiles: {
        Row: {
          id: string | null
          full_name: string | null
          avatar_url: string | null
          role_title: string | null
          emoji_status: string | null
          bio: string | null
          timezone: string | null
          xp: number | null
          current_streak: number | null
          longest_streak: number | null
          created_at: string | null
          onboarding_completed_at: string | null
          welcome_email_sent_at: string | null
          deleted_at: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      admit_user_to_workspace: {
        Args: { p_auth_user: string; p_mode: string; p_is_admin: boolean }
        Returns: Json
      }
      register_with_email: {
        Args: { p_email: string; p_password: string; p_mode?: string }
        Returns: Json
      }
      create_workspace: {
        Args: { p_name: string }
        Returns: Json
      }
      create_password_reset_token: {
        Args: { p_email: string }
        Returns: Json
      }
      consume_password_reset_token: {
        Args: { p_token: string; p_new_password: string }
        Returns: Json
      }
      is_workspace_admin: {
        Args: { ws: string }
        Returns: boolean
      }
      is_workspace_owner: {
        Args: { ws: string }
        Returns: boolean
      }
      can_edit_columns: {
        Args: { p_project: string }
        Returns: boolean
      }
      delete_column_and_move_tasks: {
        Args: { p_column_id: string; p_target_column_id: string }
        Returns: Json
      }
      create_project_with_columns: {
        Args: {
          p_workspace_id: string
          p_name: string
          p_key: string
          p_client_id: string | null
          p_color: string
          p_description: string
          p_start_date: string | null
          p_end_date: string | null
          p_emoji: string
          p_columns: Json
          p_save_template_name?: string | null
        }
        Returns: Json
      }
      create_workspace_invite: {
        Args: { p_workspace_id: string; p_email: string; p_role?: string }
        Returns: Json
      }
      accept_workspace_invite: {
        Args: { p_token: string }
        Returns: Json
      }
      enqueue_email: {
        Args: {
          p_workspace_id: string | null
          p_type: string
          p_to_email: string
          p_to_user_id: string | null
          p_payload: Json
          p_idempotency_key: string
          p_send_after?: string
        }
        Returns: string
      }
      list_email_outbox_log: {
        Args: { p_workspace_id: string }
        Returns: {
          id: string
          event_type: string
          to_email: string
          status: string
          attempts: number
          last_error: string | null
          subject: string
          sent_at: string | null
          created_at: string
        }[]
      }
      anonymise_profile: {
        Args: { p_profile: string }
        Returns: undefined | null
      }
      award_cycle_goal: {
        Args: { p_cycle: string }
        Returns: number
      }
      current_profile_id: {
        Args: Record<string, never>
        Returns: string
      }
      get_my_private_profile: {
        Args: Record<string, never>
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
}

type PublicSchema = Database["public"]

export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"]
export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"]
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"]
