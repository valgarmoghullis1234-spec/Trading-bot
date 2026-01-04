-- Disable email confirmation in Supabase
-- Run this in your Supabase SQL Editor

-- This SQL may not work on all Supabase versions
-- The BEST way is to use the Supabase Dashboard:

-- Go to: Authentication > Settings
-- Set "Enable email confirmations" to OFF
-- Set "Enable email confirmations for new signups" to OFF

-- If you need to do it via SQL, try this approach:
-- (Note: This might not work depending on your Supabase version)

-- Try to update the auth settings
DO $$
BEGIN
    -- Attempt to disable email confirmation
    -- This is a placeholder - actual method depends on Supabase version
    NULL;
EXCEPTION WHEN OTHERS THEN
    -- If SQL doesn't work, use dashboard method
    RAISE NOTICE 'Please use Supabase Dashboard to disable email confirmation';
END $$;
