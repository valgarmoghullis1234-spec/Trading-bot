import { createClient } from '@supabase/supabase-js';

// IMPORTANT: Replace these with your actual Supabase URL and anon key
// You can get these from your Supabase project dashboard > Settings > API
const supabaseUrl = 'https://oxlzvpcwodpnvzjqqsum.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im94bHp2cGN3b2RwbnZ6anFxc3VtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY2NTQxMTYsImV4cCI6MjA4MjIzMDExNn0.XIcdxBMOihOasybpXgOsevuk2hYJO0qhV_2lVsKJdPo';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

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
          role: 'admin' | 'member' | 'viewer';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          avatar_url?: string | null;
          team_id?: string | null;
          role?: 'admin' | 'member' | 'viewer';
        };
        Update: {
          email?: string;
          full_name?: string | null;
          avatar_url?: string | null;
          team_id?: string | null;
          role?: 'admin' | 'member' | 'viewer';
        };
      };
      teams: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          name: string;
          description?: string | null;
          created_by: string;
        };
        Update: {
          name?: string;
          description?: string | null;
        };
      };
      products: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          team_id: string;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          name: string;
          description?: string | null;
          team_id: string;
          created_by: string;
        };
        Update: {
          name?: string;
          description?: string | null;
        };
      };
      features: {
        Row: {
          id: string;
          title: string;
          description: string | null;
          product_id: string;
          reach: number;
          impact: number;
          confidence: number;
          effort: number;
          score: number;
          status: 'backlog' | 'planned' | 'in_progress' | 'completed' | 'archived';
          priority: 'low' | 'medium' | 'high' | 'critical';
          assigned_to: string | null;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          title: string;
          description?: string | null;
          product_id: string;
          reach?: number;
          impact?: number;
          confidence?: number;
          effort?: number;
          score?: number;
          status?: 'backlog' | 'planned' | 'in_progress' | 'completed' | 'archived';
          priority?: 'low' | 'medium' | 'high' | 'critical';
          assigned_to?: string | null;
          created_by: string;
        };
        Update: {
          title?: string;
          description?: string | null;
          reach?: number;
          impact?: number;
          confidence?: number;
          effort?: number;
          score?: number;
          status?: 'backlog' | 'planned' | 'in_progress' | 'completed' | 'archived';
          priority?: 'low' | 'medium' | 'high' | 'critical';
          assigned_to?: string | null;
        };
      };
      votes: {
        Row: {
          id: string;
          feature_id: string;
          user_id: string;
          vote: 1 | 2 | 3 | 4 | 5;
          comment: string | null;
          created_at: string;
        };
        Insert: {
          feature_id: string;
          user_id: string;
          vote: 1 | 2 | 3 | 4 | 5;
          comment?: string | null;
        };
        Update: {
          vote?: 1 | 2 | 3 | 4 | 5;
          comment?: string | null;
        };
      };
    };
  };
}
