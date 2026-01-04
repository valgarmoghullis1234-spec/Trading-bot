-- Fix RLS policies for projects table
-- Run these SQL commands in your Supabase SQL Editor

-- 1. Enable RLS on projects table (if not already enabled)
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

-- 2. Drop existing policies (if they exist)
DROP POLICY IF EXISTS "Users can view their own projects" ON projects;
DROP POLICY IF EXISTS "Users can create their own projects" ON projects;
DROP POLICY IF EXISTS "Users can update their own projects" ON projects;
DROP POLICY IF EXISTS "Users can delete their own projects" ON projects;

-- 3. Create new policies for authenticated users
CREATE POLICY "Users can view their own projects" ON projects
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own projects" ON projects
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own projects" ON projects
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own projects" ON projects
  FOR DELETE USING (auth.uid() = user_id);

-- 4. Enable RLS on project_items table (if not already enabled)
ALTER TABLE project_items ENABLE ROW LEVEL SECURITY;

-- 5. Drop existing policies for project_items (if they exist)
DROP POLICY IF EXISTS "Users can view their own project items" ON project_items;
DROP POLICY IF EXISTS "Users can create their own project items" ON project_items;
DROP POLICY IF EXISTS "Users can update their own project items" ON project_items;
DROP POLICY IF EXISTS "Users can delete their own project items" ON project_items;

-- 6. Create new policies for project_items
CREATE POLICY "Users can view their own project items" ON project_items
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own project items" ON project_items
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own project items" ON project_items
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own project items" ON project_items
  FOR DELETE USING (auth.uid() = user_id);
