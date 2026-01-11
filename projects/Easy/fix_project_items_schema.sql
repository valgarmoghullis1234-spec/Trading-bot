-- Fix project_items table schema
-- Add missing columns and ensure proper structure

-- Add due_date column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='project_items' 
        AND column_name='due_date'
    ) THEN
        ALTER TABLE project_items 
        ADD COLUMN due_date TIMESTAMPTZ;
        
        COMMENT ON COLUMN project_items.due_date IS 'Due date for the item (optional)';
    END IF;
END $$;

-- Add item_type column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='project_items' 
        AND column_name='item_type'
    ) THEN
        ALTER TABLE project_items 
        ADD COLUMN item_type TEXT DEFAULT 'story';
        
        COMMENT ON COLUMN project_items.item_type IS 'Type of item (story, bug, feature, task, improvement)';
    END IF;
END $$;

-- Add status column if it doesn't exist (for future use)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='project_items' 
        AND column_name='status'
    ) THEN
        ALTER TABLE project_items 
        ADD COLUMN status TEXT DEFAULT 'active';
        
        COMMENT ON COLUMN project_items.status IS 'Item status (active, completed, archived)';
    END IF;
END $$;

-- Add prioritization_model column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='project_items' 
        AND column_name='prioritization_model'
    ) THEN
        ALTER TABLE project_items 
        ADD COLUMN prioritization_model TEXT;
        
        COMMENT ON COLUMN project_items.prioritization_model IS 'Prioritization model used for this item';
    END IF;
END $$;

-- Add priority column if it doesn't exist (for MoSCoW and other models)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='project_items' 
        AND column_name='priority'
    ) THEN
        ALTER TABLE project_items 
        ADD COLUMN priority TEXT;
        
        COMMENT ON COLUMN project_items.priority IS 'Priority level (must, should, could, wont, high, medium, low)';
    END IF;
END $$;

-- Add ease column if it doesn't exist (for ICE model)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='project_items' 
        AND column_name='ease'
    ) THEN
        ALTER TABLE project_items 
        ADD COLUMN ease TEXT;
        
        COMMENT ON COLUMN project_items.ease IS 'Ease of implementation (high, medium, low)';
    END IF;
END $$;

-- Add business_value column if it doesn't exist (for MoSCoW model)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='project_items' 
        AND column_name='business_value'
    ) THEN
        ALTER TABLE project_items 
        ADD COLUMN business_value TEXT;
        
        COMMENT ON COLUMN project_items.business_value IS 'Business value (critical, high, medium, low)';
    END IF;
END $$;

-- Add risk_level column if it doesn't exist (for MoSCoW model)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='project_items' 
        AND column_name='risk_level'
    ) THEN
        ALTER TABLE project_items 
        ADD COLUMN risk_level TEXT;
        
        COMMENT ON COLUMN project_items.risk_level IS 'Risk level (high, medium, low)';
    END IF;
END $$;

-- Add value column if it doesn't exist (for Custom model)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='project_items' 
        AND column_name='value'
    ) THEN
        ALTER TABLE project_items 
        ADD COLUMN value DECIMAL(10,2);
        
        COMMENT ON COLUMN project_items.value IS 'Custom value score';
    END IF;
END $$;

-- Add strategic column if it doesn't exist (for Custom model)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name='project_items' 
        AND column_name='strategic'
    ) THEN
        ALTER TABLE project_items 
        ADD COLUMN strategic TEXT;
        
        COMMENT ON COLUMN project_items.strategic IS 'Strategic importance (high, medium, low)';
    END IF;
END $$;

-- Update existing items to have default values
UPDATE project_items 
SET 
    prioritization_model = 'rice',
    item_type = 'story',
    status = 'active'
WHERE prioritization_model IS NULL OR item_type IS NULL OR status IS NULL;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_project_items_due_date ON project_items(due_date);
CREATE INDEX IF NOT EXISTS idx_project_items_status ON project_items(status);
CREATE INDEX IF NOT EXISTS idx_project_items_type ON project_items(item_type);

-- Re-enable RLS policies with updated columns
DROP POLICY IF EXISTS "Users can view own project items" ON project_items;
DROP POLICY IF EXISTS "Users can create own project items" ON project_items;
DROP POLICY IF EXISTS "Users can update own project items" ON project_items;
DROP POLICY IF EXISTS "Users can delete own project items" ON project_items;

CREATE POLICY "Users can view own project items" ON project_items
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create own project items" ON project_items
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own project items" ON project_items
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own project items" ON project_items
  FOR DELETE USING (auth.uid() = user_id);
