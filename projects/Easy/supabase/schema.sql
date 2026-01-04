-- Supabase Schema for Prioritize App
-- Run this in your Supabase project SQL Editor

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create custom types
CREATE TYPE user_role AS ENUM ('admin', 'member', 'viewer');
CREATE TYPE feature_status AS ENUM ('backlog', 'planned', 'in_progress', 'completed', 'archived');
CREATE TYPE priority_level AS ENUM ('low', 'medium', 'high', 'critical');

-- Teams table
CREATE TABLE teams (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Profiles table (extends auth.users)
CREATE TABLE profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT,
  full_name TEXT,
  avatar_url TEXT,
  team_id UUID REFERENCES teams(id) ON DELETE SET NULL,
  role user_role DEFAULT 'member',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Products table
CREATE TABLE products (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  team_id UUID REFERENCES teams(id) ON DELETE CASCADE,
  created_by UUID REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Features table
CREATE TABLE features (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,
  reach DECIMAL DEFAULT 1,
  impact DECIMAL DEFAULT 1,
  confidence DECIMAL DEFAULT 100,
  effort DECIMAL DEFAULT 1,
  score DECIMAL GENERATED ALWAYS AS ((reach * impact * (confidence / 100)) / effort) STORED,
  status feature_status DEFAULT 'backlog',
  priority priority_level DEFAULT 'medium',
  assigned_to UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_by UUID REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Votes table for team voting
CREATE TABLE votes (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  feature_id UUID REFERENCES features(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  vote INTEGER CHECK (vote >= 1 AND vote <= 5),
  comment TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(feature_id, user_id)
);

-- Create indexes for better performance
CREATE INDEX idx_profiles_team_id ON profiles(team_id);
CREATE INDEX idx_products_team_id ON products(team_id);
CREATE INDEX idx_features_product_id ON features(product_id);
CREATE INDEX idx_features_status ON features(status);
CREATE INDEX idx_features_priority ON features(priority);
CREATE INDEX idx_features_score ON features(score DESC);
CREATE INDEX idx_votes_feature_id ON votes(feature_id);

-- Row Level Security (RLS) policies

-- Profiles RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update their own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Team members can view team profiles" ON profiles FOR SELECT USING (
  team_id IN (
    SELECT team_id FROM profiles WHERE id = auth.uid()
  )
);

-- Teams RLS
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Team members can view their teams" ON teams FOR SELECT USING (
  id IN (
    SELECT team_id FROM profiles WHERE id = auth.uid()
  )
);
CREATE POLICY "Team members can update their teams" ON teams FOR UPDATE USING (
  id IN (
    SELECT team_id FROM profiles WHERE id = auth.uid()
  )
);

-- Products RLS
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Team members can view team products" ON products FOR SELECT USING (
  team_id IN (
    SELECT team_id FROM profiles WHERE id = auth.uid()
  )
);
CREATE POLICY "Team members can create team products" ON products FOR INSERT WITH CHECK (
  team_id IN (
    SELECT team_id FROM profiles WHERE id = auth.uid()
  )
);
CREATE POLICY "Team members can update team products" ON products FOR UPDATE USING (
  team_id IN (
    SELECT team_id FROM profiles WHERE id = auth.uid()
  )
);

-- Features RLS
ALTER TABLE features ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Team members can view team features" ON features FOR SELECT USING (
  product_id IN (
    SELECT id FROM products WHERE team_id IN (
      SELECT team_id FROM profiles WHERE id = auth.uid()
    )
  )
);
CREATE POLICY "Team members can create team features" ON features FOR INSERT WITH CHECK (
  product_id IN (
    SELECT id FROM products WHERE team_id IN (
      SELECT team_id FROM profiles WHERE id = auth.uid()
    )
  )
);
CREATE POLICY "Team members can update team features" ON features FOR UPDATE USING (
  product_id IN (
    SELECT id FROM products WHERE team_id IN (
      SELECT team_id FROM profiles WHERE id = auth.uid()
    )
  )
);

-- Votes RLS
ALTER TABLE votes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Team members can vote on team features" ON votes FOR ALL USING (
  feature_id IN (
    SELECT id FROM features WHERE product_id IN (
      SELECT id FROM products WHERE team_id IN (
        SELECT team_id FROM profiles WHERE id = auth.uid()
      )
    )
  )
);

-- Functions and triggers for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_teams_updated_at BEFORE UPDATE ON teams
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_features_updated_at BEFORE UPDATE ON features
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to create profile automatically after signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
