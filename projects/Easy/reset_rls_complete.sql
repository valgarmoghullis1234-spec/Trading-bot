-- Complete RLS reset for projects table

-- 1. Enable RLS on the projects table
ALTER TABLE "projects" ENABLE ROW LEVEL SECURITY;

-- 2. Drop ALL existing policies
DROP POLICY IF EXISTS "Enable insert for authenticated users" ON "projects";
DROP POLICY IF EXISTS "Enable select for users based on user_id" ON "projects";
DROP POLICY IF EXISTS "Enable update for users based on user_id" ON "projects";
DROP POLICY IF EXISTS "Enable delete for users based on user_id" ON "projects";
DROP POLICY IF EXISTS "Users can insert their own projects" ON "projects";
DROP POLICY IF EXISTS "Users can read their own projects" ON "projects";
DROP POLICY IF EXISTS "Users can update their own projects" ON "projects";
DROP POLICY IF EXISTS "Users can delete their own projects" ON "projects";

-- 3. Create new policies with correct syntax
CREATE POLICY "Users can insert their own projects" ON "projects" FOR INSERT WITH CHECK (
  auth.uid() = user_id
);

CREATE POLICY "Users can read their own projects" ON "projects" FOR SELECT USING (
  auth.uid() = user_id
);

CREATE POLICY "Users can update their own projects" ON "projects" FOR UPDATE WITH CHECK (
  auth.uid() = user_id
);

CREATE POLICY "Users can delete their own projects" ON "projects" FOR DELETE USING (
  auth.uid() = user_id
);

-- 4. Verify policies were created
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd
FROM pg_policies 
WHERE tablename = 'projects';
