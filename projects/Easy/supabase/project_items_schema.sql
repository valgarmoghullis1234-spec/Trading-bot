CREATE TABLE IF NOT EXISTS project_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  reach DECIMAL(10,2) NOT NULL,
  impact DECIMAL(10,2) NOT NULL,
  confidence DECIMAL(10,2) NOT NULL,
  effort DECIMAL(10,2) NOT NULL,
  rice_score DECIMAL(10,2) GENERATED ALWAYS AS ((reach * impact * confidence) / effort) STORED,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE project_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own project items" ON project_items
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create own project items" ON project_items
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own project items" ON project_items
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own project items" ON project_items
  FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_project_items_project_id ON project_items(project_id);
CREATE INDEX IF NOT EXISTS idx_project_items_user_id ON project_items(user_id);
CREATE INDEX IF NOT EXISTS idx_project_items_rice_score ON project_items(rice_score DESC);

CREATE TRIGGER update_project_items_updated_at
  BEFORE UPDATE ON project_items
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
