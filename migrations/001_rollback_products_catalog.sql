-- Rollback Migration: Drop products_catalog table and related objects
-- Database: products_write_db

-- Drop trigger first
DROP TRIGGER IF EXISTS update_products_catalog_updated_at ON products_catalog;

-- Drop function
DROP FUNCTION IF EXISTS update_updated_at_column();

-- Drop indexes
DROP INDEX IF EXISTS idx_products_catalog_created_at;

-- Drop table
DROP TABLE IF EXISTS products_catalog;