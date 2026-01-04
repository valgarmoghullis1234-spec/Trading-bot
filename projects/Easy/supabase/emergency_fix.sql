-- Emergency fix: Disable RLS temporarily to get app working
ALTER TABLE profiles DISABLE ROW LEVEL SECURITY;
ALTER TABLE teams DISABLE ROW LEVEL SECURITY;
ALTER TABLE products DISABLE ROW LEVEL SECURITY;
ALTER TABLE features DISABLE ROW LEVEL SECURITY;
ALTER TABLE votes DISABLE ROW LEVEL SECURITY;
ALTER TABLE onboarding_responses DISABLE ROW LEVEL SECURITY;

-- This will allow the app to work while we fix the RLS policies
-- Run this first, then run the fix_rls_policies.sql to re-enable with correct policies
