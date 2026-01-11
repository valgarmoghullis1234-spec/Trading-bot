-- Check the current check_ice_fields constraint definition
SELECT 
    conname,
    pg_get_constraintdef(oid) AS definition
FROM pg_constraint 
WHERE conrelid = (
    SELECT oid FROM pg_class WHERE relname = 'project_items'
) 
  AND conname = 'check_ice_fields';
