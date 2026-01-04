-- Re-enable RLS and create proper policies

-- 1. Re-enable RLS
ALTER TABLE "projects" ENABLE ROW LEVEL SECURITY;

-- 2. Drop all existing policies
DROP POLICY IF EXISTS "Users can insert their own projects" ON "projects";
DROP POLICY IF EXISTS "Users can read their own projects" ON "projects";
DROP POLICY IF EXISTS "Users can update their own projects" ON "projects";
DROP POLICY IF EXISTS "Users can delete their own projects" ON "projects";

-- 3. Create policies for authenticated users
CREATE POLICY "Enable insert for authenticated users" ON "projects" FOR INSERT WITH CHECK (
  auth.role() = 'authenticated'
);

CREATE POLICY "Enable select for authenticated users" ON "projects" FOR SELECT USING (
  auth.role() = 'authenticated'
);

CREATE POLICY "Enable update for authenticated users" ON "projects" FOR UPDATE WITH CHECK (
  auth.role() = 'authenticated'
);

CREATE POLICY "Enable delete for authenticated users" ON "projects" FOR DELETE USING (
  auth.role() = 'authenticated'
);

-- 4. Verify policies
SELECT policyname, cmd, roles FROM pg_policies WHERE tablename = 'projects';
