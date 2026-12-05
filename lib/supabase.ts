import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createBrowserClient } from '@supabase/ssr';

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = 'candidate' | 'recruiter';

export type ProfileRow = {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  role: UserRole | null;
  created_at: string;
  updated_at: string;
};

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '12';
  };
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: {
          id: string;
          email?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
          role?: UserRole | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
          role?: UserRole | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      candidates: {
        Row: {
          id: string;
          user_id: string | null;
          full_name: string;
          email: string | null;
          phone: string | null;
          github_username: string | null;
          linkedin_url: string | null;
          current_role: string | null;
          years_of_experience: number | null;
          pipeline_status: string;
          is_ghost_twin: boolean;
          file_name: string | null;
          resume_text: string;
          github_data: Json | null;
          interview_transcript: string;
          code_submission: Json | null;
          knowledge_base: string;
          proctoring_log: Json | null;
          recruiter_notes: string | null;
          audio_data: string | null;
          word_count: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          full_name: string;
          email?: string | null;
          phone?: string | null;
          github_username?: string | null;
          linkedin_url?: string | null;
          current_role?: string | null;
          years_of_experience?: number | null;
          pipeline_status?: string;
          is_ghost_twin?: boolean;
          file_name?: string | null;
          resume_text?: string;
          github_data?: Json | null;
          interview_transcript?: string;
          code_submission?: Json | null;
          knowledge_base?: string;
          proctoring_log?: Json | null;
          recruiter_notes?: string | null;
          audio_data?: string | null;
          word_count?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          full_name?: string;
          email?: string | null;
          phone?: string | null;
          github_username?: string | null;
          linkedin_url?: string | null;
          current_role?: string | null;
          years_of_experience?: number | null;
          pipeline_status?: string;
          is_ghost_twin?: boolean;
          file_name?: string | null;
          resume_text?: string;
          github_data?: Json | null;
          interview_transcript?: string;
          code_submission?: Json | null;
          knowledge_base?: string;
          proctoring_log?: Json | null;
          recruiter_notes?: string | null;
          audio_data?: string | null;
          word_count?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      evaluations: {
        Row: {
          id: string;
          candidate_id: string;
          psychometrics: Json | null;
          trust_score: Json | null;
          consistency_table: Json | null;
          jd_match: Json | null;
          hire_recommendation: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          candidate_id: string;
          psychometrics?: Json | null;
          trust_score?: Json | null;
          consistency_table?: Json | null;
          jd_match?: Json | null;
          hire_recommendation?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          candidate_id?: string;
          psychometrics?: Json | null;
          trust_score?: Json | null;
          consistency_table?: Json | null;
          jd_match?: Json | null;
          hire_recommendation?: Json | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'evaluations_candidate_id_fkey';
            columns: ['candidate_id'];
            isOneToOne: false;
            referencedRelation: 'candidates';
            referencedColumns: ['id'];
          },
        ];
      };
      twin_messages: {
        Row: {
          id: string;
          candidate_id: string;
          role: 'recruiter' | 'twin' | 'agent_cto' | 'agent_hr' | 'agent_pm';
          content: string;
          evidence_quote: string | null;
          source_type:
            | 'Resume'
            | 'GitHub'
            | 'Live Interview'
            | 'Unknown'
            | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          candidate_id: string;
          role: 'recruiter' | 'twin' | 'agent_cto' | 'agent_hr' | 'agent_pm';
          content: string;
          evidence_quote?: string | null;
          source_type?:
            | 'Resume'
            | 'GitHub'
            | 'Live Interview'
            | 'Unknown'
            | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          candidate_id?: string;
          role?: 'recruiter' | 'twin' | 'agent_cto' | 'agent_hr' | 'agent_pm';
          content?: string;
          evidence_quote?: string | null;
          source_type?:
            | 'Resume'
            | 'GitHub'
            | 'Live Interview'
            | 'Unknown'
            | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'twin_messages_candidate_id_fkey';
            columns: ['candidate_id'];
            isOneToOne: false;
            referencedRelation: 'candidates';
            referencedColumns: ['id'];
          },
        ];
      };
      activity_logs: {
        Row: {
          id: string;
          candidate_id: string;
          event_type: string;
          description: string;
          metadata: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          candidate_id: string;
          event_type: string;
          description: string;
          metadata?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          candidate_id?: string;
          event_type?: string;
          description?: string;
          metadata?: Json | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'activity_logs_candidate_id_fkey';
            columns: ['candidate_id'];
            isOneToOne: false;
            referencedRelation: 'candidates';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      get_my_role: {
        Args: Record<string, never>;
        Returns: string | null;
      };
      claim_initial_role: {
        Args: { p_role: string };
        Returns: string;
      };
      get_my_candidate_status: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          full_name: string;
          current_role: string | null;
          pipeline_status: string;
          word_count: number;
          is_evaluated: boolean;
          created_at: string;
          updated_at: string;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
export const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || '';

const globalForSupabase = globalThis as unknown as {
  __neurotwinSupabaseServerFallback?: SupabaseClient<Database>;
};

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

/**
 * Returns the browser SSR-cookie Supabase client when running in the browser.
 * Server Components and Route Handlers should use `createServerSupabaseClient()` from `@/lib/supabase/server`.
 */
export function getSupabaseClient(): SupabaseClient<Database> | null {
  if (!isSupabaseConfigured()) return null;

  if (typeof window !== 'undefined') {
    return createBrowserClient<Database>(
      supabaseUrl,
      supabaseAnonKey
    ) as unknown as SupabaseClient<Database>;
  }

  if (!globalForSupabase.__neurotwinSupabaseServerFallback) {
    globalForSupabase.__neurotwinSupabaseServerFallback =
      createClient<Database>(supabaseUrl, supabaseAnonKey, {
        auth: {
          persistSession: false,
        },
      });
  }
  return globalForSupabase.__neurotwinSupabaseServerFallback;
}

export const supabase = getSupabaseClient();
