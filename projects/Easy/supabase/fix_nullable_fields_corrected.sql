-- Fix RICE columns to be nullable for non-RICE models
-- This allows MoSCoW, ICE, and Custom models to work without requiring RICE fields

-- Make RICE columns nullable (they should only be required for RICE model)
ALTER TABLE project_items 
ALTER COLUMN reach DROP NOT NULL,
ALTER COLUMN impact DROP NOT NULL,
ALTER COLUMN confidence DROP NOT NULL,
ALTER COLUMN effort DROP NOT NULL;

-- Add check constraints to ensure data consistency for each model
-- This ensures that RICE items have proper numeric values while other models can have nulls

-- RICE model should have all numeric fields
ALTER TABLE project_items 
ADD CONSTRAINT check_rice_fields 
CHECK (
  (prioritization_model = 'RICE' AND 
   reach IS NOT NULL AND 
   impact IS NOT NULL AND 
   confidence IS NOT NULL AND 
   effort IS NOT NULL AND
   reach >= 0 AND impact >= 0 AND confidence >= 0 AND effort >= 0) OR
  (prioritization_model != 'RICE')
);

-- MoSCoW model should have required string fields
ALTER TABLE project_items 
ADD CONSTRAINT check_moscow_fields 
CHECK (
  (prioritization_model = 'MoSCoW' AND 
   priority_level IS NOT NULL AND 
   business_value IS NOT NULL AND 
   implementation_effort IS NOT NULL AND 
   risk_level IS NOT NULL) OR
  (prioritization_model != 'MoSCoW')
);

-- ICE model should have required numeric fields (FIXED: was incorrectly referencing RICE)
ALTER TABLE project_items 
ADD CONSTRAINT check_ice_fields 
CHECK (
  (prioritization_model = 'ICE' AND 
   impact IS NOT NULL AND 
   confidence IS NOT NULL AND 
   ease_score IS NOT NULL AND
   impact >= 1 AND impact <= 5 AND 
   confidence >= 1 AND confidence <= 5 AND 
   ease_score >= 1 AND ease_score <= 5) OR
  (prioritization_model != 'ICE')
);

-- Update any existing records that might violate constraints
UPDATE project_items 
SET reach = 0, impact = 0, confidence = 0, effort = 0 
WHERE prioritization_model != 'RICE' AND (reach IS NULL OR impact IS NULL OR confidence IS NULL OR effort IS NULL);
