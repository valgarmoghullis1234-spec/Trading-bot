-- Update project_items table to support dynamic prioritization fields
-- This migration adds flexible fields that can store data for any prioritization model

-- First, let's add new flexible columns for dynamic fields
ALTER TABLE project_items 
ADD COLUMN IF NOT EXISTS priority_level TEXT,
ADD COLUMN IF NOT EXISTS business_value TEXT,
ADD COLUMN IF NOT EXISTS implementation_effort TEXT,
ADD COLUMN IF NOT EXISTS risk_level TEXT,
ADD COLUMN IF NOT EXISTS ease_score INTEGER,
ADD COLUMN IF NOT EXISTS value_score INTEGER,
ADD COLUMN IF NOT EXISTS strategic_alignment TEXT,
ADD COLUMN IF NOT EXISTS prioritization_model TEXT;

-- Update existing records to set their prioritization model based on current data
UPDATE project_items 
SET prioritization_model = 'RICE' 
WHERE prioritization_model IS NULL;

-- For existing RICE items, we can keep the original fields as-is
-- New items with different models will use the new fields

-- Add a comment to document the new flexible approach
COMMENT ON TABLE project_items IS 'Project items with flexible prioritization models. RICE uses reach/impact/confidence/effort fields, while other models use the new flexible fields.';
