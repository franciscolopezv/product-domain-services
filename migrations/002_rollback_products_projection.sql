-- Rollback: Drop products_projection table and indexes

DROP INDEX IF EXISTS idx_products_projection_created_at;
DROP INDEX IF EXISTS idx_products_projection_name;
DROP TABLE IF EXISTS products_projection;