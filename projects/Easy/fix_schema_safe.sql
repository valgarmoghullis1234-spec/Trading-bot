-- Safe schema fixes for project_items table
-- This script adds missing columns without complex DO blocks

-- 1. Add due_date column
ALTER TABLE project_items 
ADD COLUMN IF NOT EXISTS due_date TIMESTAMPTZ;

COMMENT ON COLUMN project_items.due_date IS 'Due date for item (optional)';

-- 2. Add item_type column  
ALTER TABLE project_items 
ADD COLUMN IF NOT EXISTS item_type TEXT DEFAULT 'story';

COMMENT ON COLUMN project_items.item_type IS 'Type of item (story, bug, feature, task, improvement)';

-- 3. Add status column
ALTER TABLE project_items 
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active';

COMMENT ON COLUMN project_items.status IS 'Item status (active, completed, archived)';

-- 4. Add prioritization_model column
ALTER TABLE project_items 
ADD COLUMN IF NOT EXISTS prioritization_model TEXT;

COMMENT ON COLUMN project_items.prioritization_model IS 'Prioritization model used for this item';

-- 5. Add priority column (for MoSCoW and other models)
ALTER TABLE project_items 
ADD COLUMN IF NOT EXISTS priority TEXT;

COMMENT ON COLUMN project_items.priority IS 'Priority level (must, should, could, wont, high, medium, low)';

-- 6. Add ease column (for ICE model)
ALTER TABLE project_items 
ADD COLUMN IF NOT EXISTS ease TEXT;

COMMENT ON COLUMN project_items.ease IS 'Ease of implementation (high, medium, low)';

-- 7. Add business_value column (for MoSCoW model)
ALTER TABLE project_items 
ADD COLUMN IF NOT EXISTS business_value TEXT;

COMMENT ON COLUMN project_items.business_value IS 'Business value (critical, high, medium, low)';

-- 8. Add risk_level column (for MoSCoW model)
ALTER TABLE project_items 
ADD COLUMN IF NOT EXISTS risk_level TEXT;

COMMENT ON COLUMN project_items.risk_level IS 'Risk level (high, medium, low)';

-- 9. Add value column (for Custom model)
ALTER TABLE project_items 
ADD COLUMN IF NOT EXISTS value DECIMAL(10,2);

COMMENT ON COLUMN project_items.value IS 'Custom value score';

-- 10. Add strategic column (for Custom model)
ALTER TABLE project_items 
ADD COLUMN IF NOT EXISTS strategic TEXT;

COMMENT ON COLUMN project_items.strategic IS 'Strategic importance (high, medium, low)';

-- 11. Update existing items to have default values
UPDATE project_items 
SET 
    prioritization_model = COALESCE(prioritization_model, 'rice'),
    item_type = COALESCE(item_type, 'story'),
    status = COALESCE(status, 'active')
WHERE prioritization_model IS NULL OR item_type IS NULL OR status IS NULL;

-- 12. Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_project_items_due_date ON project_items(due_date);
CREATE INDEX IF NOT EXISTS idx_project_items_status ON project_items(status);
CREATE INDEX IF NOT EXISTS idx_project_items_type ON project_items(item_type);

-- 13. Recreate RLS policies with updated columns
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
