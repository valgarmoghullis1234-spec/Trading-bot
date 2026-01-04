-- Disable email confirmation in Supabase
-- Run this in your Supabase SQL Editor

-- Update auth configuration to disable email confirmation
UPDATE auth.config 
SET 
  sign_up_email_require_confirmation = false,
  sign_up_email_autoconfirm = true;

-- Alternative: You can also do this in Supabase Dashboard:
-- 1. Go to Authentication > Settings
-- 2. Set "Enable email confirmations" to OFF
-- 3. Set "Enable email confirmations for new signups" to OFF
