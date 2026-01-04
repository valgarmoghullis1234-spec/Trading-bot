-- Add Value vs Effort model support
-- Add nullable columns for Value vs Effort fields
ALTER TABLE project_items 
ADD COLUMN IF NOT EXISTS value_score INTEGER,
ADD COLUMN IF NOT EXISTS effort_score INTEGER;

-- Add check constraint for Value vs Effort model (only if it doesn't exist)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'check_value_effort_fields' 
        AND conrelid = 'project_items'::regclass
    ) THEN
        ALTER TABLE project_items 
        ADD CONSTRAINT check_value_effort_fields 
        CHECK (
          (prioritization_model = 'Value vs Effort' AND value_score IS NOT NULL AND effort_score IS NOT NULL) OR
          (prioritization_model != 'Value vs Effort')
        );
    END IF;
END $$;

-- Update existing records with null values for Value vs Effort
UPDATE project_items 
SET value_score = NULL, effort_score = NULL 
WHERE prioritization_model != 'Value vs Effort';
