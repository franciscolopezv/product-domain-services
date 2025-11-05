-- Migration: Create products_catalog table for write database
-- Database: products_write_db

CREATE TABLE IF NOT EXISTS products_catalog (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    version INTEGER DEFAULT 1
);

-- Create index for performance on created_at queries
CREATE INDEX IF NOT EXISTS idx_products_catalog_created_at ON products_catalog(created_at);

-- Create trigger to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_products_catalog_updated_at 
    BEFORE UPDATE ON products_catalog 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();