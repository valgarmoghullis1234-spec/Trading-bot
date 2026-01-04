-- Add new columns to project_items table
ALTER TABLE project_items 
ADD COLUMN due_date TIMESTAMPTZ,
ADD COLUMN item_type TEXT DEFAULT 'story';

-- Add comments for documentation
COMMENT ON COLUMN project_items.due_date IS 'Due date for the item';
COMMENT ON COLUMN project_items.item_type IS 'Type of item (story, bug, feature, task, improvement)';
