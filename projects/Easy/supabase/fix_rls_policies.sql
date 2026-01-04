-- Drop existing problematic RLS policies
DROP POLICY IF EXISTS "Users can view their own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON profiles;
DROP POLICY IF EXISTS "Team members can view team profiles" ON profiles;

DROP POLICY IF EXISTS "Team members can view their teams" ON teams;
DROP POLICY IF EXISTS "Team members can update their teams" ON teams;

DROP POLICY IF EXISTS "Team members can view team products" ON products;
DROP POLICY IF EXISTS "Team members can create team products" ON products;
DROP POLICY IF EXISTS "Team members can update team products" ON products;

DROP POLICY IF EXISTS "Team members can view team features" ON features;
DROP POLICY IF EXISTS "Team members can create team features" ON features;
DROP POLICY IF EXISTS "Team members can update team features" ON features;

DROP POLICY IF EXISTS "Team members can view team votes" ON votes;
DROP POLICY IF EXISTS "Team members can create team votes" ON votes;
DROP POLICY IF EXISTS "Team members can update team votes" ON votes;

-- Create simplified, non-recursive RLS policies

-- Profiles RLS (Fixed)
CREATE POLICY "Users can view their own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update their own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert their own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Teams RLS (Fixed)
CREATE POLICY "Users can view their teams" ON teams FOR SELECT USING (
  created_by = auth.uid()
);
CREATE POLICY "Users can update their teams" ON teams FOR UPDATE USING (
  created_by = auth.uid()
);
CREATE POLICY "Users can create teams" ON teams FOR INSERT WITH CHECK (
  created_by = auth.uid()
);

-- Products RLS (Fixed)
CREATE POLICY "Users can view their team products" ON products FOR SELECT USING (
  team_id IN (
    SELECT id FROM teams WHERE created_by = auth.uid()
  )
);
CREATE POLICY "Users can create team products" ON products FOR INSERT WITH CHECK (
  team_id IN (
    SELECT id FROM teams WHERE created_by = auth.uid()
  )
);
CREATE POLICY "Users can update their team products" ON products FOR UPDATE USING (
  team_id IN (
    SELECT id FROM teams WHERE created_by = auth.uid()
  )
);

-- Features RLS (Fixed)
CREATE POLICY "Users can view their team features" ON features FOR SELECT USING (
  product_id IN (
    SELECT id FROM products WHERE 
      team_id IN (SELECT id FROM teams WHERE created_by = auth.uid())
  )
);
CREATE POLICY "Users can create team features" ON features FOR INSERT WITH CHECK (
  product_id IN (
    SELECT id FROM products WHERE 
      team_id IN (SELECT id FROM teams WHERE created_by = auth.uid())
  )
);
CREATE POLICY "Users can update their team features" ON features FOR UPDATE USING (
  product_id IN (
    SELECT id FROM products WHERE 
      team_id IN (SELECT id FROM teams WHERE created_by = auth.uid())
  )
);

-- Votes RLS (Fixed)
CREATE POLICY "Users can view their team votes" ON votes FOR SELECT USING (
  feature_id IN (
    SELECT id FROM features WHERE 
      product_id IN (
        SELECT id FROM products WHERE 
          team_id IN (SELECT id FROM teams WHERE created_by = auth.uid())
      )
  )
);
CREATE POLICY "Users can create team votes" ON votes FOR INSERT WITH CHECK (
  feature_id IN (
    SELECT id FROM features WHERE 
      product_id IN (
        SELECT id FROM products WHERE 
          team_id IN (SELECT id FROM teams WHERE created_by = auth.uid())
      )
  )
);
CREATE POLICY "Users can update their team votes" ON votes FOR UPDATE USING (
  feature_id IN (
    SELECT id FROM features WHERE 
      product_id IN (
        SELECT id FROM products WHERE 
          team_id IN (SELECT id FROM teams WHERE created_by = auth.uid())
      )
  )
);
