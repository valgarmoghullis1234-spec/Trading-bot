-- Add app_url column to projects table
ALTER TABLE projects 
ADD COLUMN IF NOT EXISTS app_url TEXT;

-- Add comment to describe the column
COMMENT ON COLUMN projects.app_url IS 'URL of the live application (optional)';

-- Create index for better performance if needed
CREATE INDEX IF NOT EXISTS idx_projects_app_url ON projects(app_url) WHERE app_url IS NOT NULL;
