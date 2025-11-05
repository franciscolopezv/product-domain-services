-- Migration: Create products_projection table for read database
-- This table stores the projected product data for query operations

CREATE TABLE IF NOT EXISTS products_projection (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE,
    last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for efficient name-based queries
CREATE INDEX IF NOT EXISTS idx_products_projection_name ON products_projection(name);

-- Create index for efficient time-based queries
CREATE INDEX IF NOT EXISTS idx_products_projection_created_at ON products_projection(created_at);