-- RLS Policies for projects table
-- These policies allow users to manage their own projects

-- Allow users to insert their own projects
CREATE POLICY ON "projects" FOR INSERT WITH CHECK (
  auth.uid() = user_id
);

-- Allow users to read their own projects
CREATE POLICY ON "projects" FOR SELECT WITH CHECK (
  auth.uid() = user_id
);

-- Allow users to update their own projects
CREATE POLICY ON "projects" FOR UPDATE WITH CHECK (
  auth.uid() = user_id
);

-- Allow users to delete their own projects
CREATE POLICY ON "projects" FOR DELETE WITH CHECK (
  auth.uid() = user_id
);

-- Allow users to read all projects (optional - for admin features)
-- CREATE POLICY ON "projects" FOR SELECT USING (true);
-- CREATE POLICY ON "projects" FOR INSERT USING (true);
