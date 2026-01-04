import { createClient } from '@supabase/supabase-js';

// Regular client for user operations
const supabaseUrl = 'https://oxlzvpcwodpnvzjqqsum.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im94bHp2cGN3b2RwbnZ6anFxc3VtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY2NTQxMTYsImV4cCI6MjA4MjIzMDExNn0.XIcdxBMOihOasybpXgOsevuk2hYJO0qhV_2lVsKJdPo';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Service role client for admin operations (bypasses RLS)
const serviceRoleKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im94bHp2cGN3b2RwbnZ6anFxc3VtIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NjY1NDExNiwiZXhwIjoyMDgyMjMwMTE2fQ.dayZH5zzi-6HkTwIYZKaqLAImq7-AZ0DSdhZEJK_A58';

export const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// Database types for TypeScript
export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          avatar_url: string | null;
          team_id: string | null;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          avatar_url?: string | null;
          team_id?: string | null;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string | null;
          avatar_url?: string | null;
          team_id?: string | null;
        };
      };
      projects: {
        Row: {
          id: string;
          name: string;
          description: string;
          app_type: string;
          business_model: string;
          tech_stack: string[];
          prioritization_model: string;
          user_id: string;
          status: string;
          items_count: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string;
          app_type: string;
          business_model: string;
          tech_stack: string[];
          prioritization_model: string;
          user_id: string;
          status?: string;
          items_count?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string;
          app_type?: string;
          business_model?: string;
          tech_stack?: string[];
          prioritization_model?: string;
          user_id?: string;
          status?: string;
          items_count?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      project_items: {
        Row: {
          id: string;
          title: string;
          description: string;
          reach: number;
          impact: number;
          confidence: number;
          effort: number;
          project_id: string;
          user_id: string;
          due_date: string | null;
          item_type: string;
          rice_score: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          description?: string;
          reach: number;
          impact: number;
          confidence: number;
          effort: number;
          project_id: string;
          user_id: string;
          due_date?: string | null;
          item_type?: string;
          rice_score?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          description?: string;
          reach?: number;
          impact?: number;
          confidence?: number;
          effort?: number;
          project_id?: string;
          user_id?: string;
          due_date?: string | null;
          item_type?: string;
          rice_score?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
    };
  };
}
