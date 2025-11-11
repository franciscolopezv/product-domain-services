-- Migration: 001_create_write_database.sql
-- Description: Create write database and initial schema for products command service
-- Date: 2025-11-04

-- Create the write database if it doesn't exist
SELECT 'CREATE DATABASE products_write_db'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'products_write_db')\gexec

-- Connect to the write database for schema creation
\c products_write_db;

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Products catalog table (Command side - CQRS Write Model)
CREATE TABLE IF NOT EXISTS products_catalog (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL CHECK (length(name) > 0 AND length(name) <= 255),
    description TEXT CHECK (description IS NULL OR length(description) <= 1000),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    version INTEGER DEFAULT 1 CHECK (version > 0)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_products_catalog_created_at ON products_catalog(created_at);
CREATE INDEX IF NOT EXISTS idx_products_catalog_name ON products_catalog(name);
CREATE INDEX IF NOT EXISTS idx_products_catalog_updated_at ON products_catalog(updated_at);

-- Event store table (for future event sourcing implementation)
CREATE TABLE IF NOT EXISTS product_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    aggregate_id UUID NOT NULL,
    event_type VARCHAR(100) NOT NULL,
    event_data JSONB NOT NULL,
    event_version INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    correlation_id UUID,
    causation_id UUID,
    user_id VARCHAR(255)
);

-- Indexes for event store
CREATE INDEX IF NOT EXISTS idx_product_events_aggregate_id ON product_events(aggregate_id);
CREATE INDEX IF NOT EXISTS idx_product_events_created_at ON product_events(created_at);
CREATE INDEX IF NOT EXISTS idx_product_events_type ON product_events(event_type);
CREATE INDEX IF NOT EXISTS idx_product_events_correlation_id ON product_events(correlation_id);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger to automatically update updated_at
DROP TRIGGER IF EXISTS update_products_catalog_updated_at ON products_catalog;
CREATE TRIGGER update_products_catalog_updated_at
    BEFORE UPDATE ON products_catalog
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Comments for documentation
COMMENT ON TABLE products_catalog IS 'Main products table for command operations (write side)';
COMMENT ON TABLE product_events IS 'Event store for event sourcing pattern';
COMMENT ON COLUMN products_catalog.version IS 'Optimistic locking version number';
COMMENT ON COLUMN product_events.aggregate_id IS 'ID of the product aggregate this event belongs to';
COMMENT ON COLUMN product_events.event_data IS 'JSON payload of the event';
COMMENT ON COLUMN product_events.correlation_id IS 'ID to correlate related events across services';
COMMENT ON COLUMN product_events.causation_id IS 'ID of the event that caused this event';

-- Insert migration record
CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(50) PRIMARY KEY,
    description TEXT,
    applied_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

INSERT INTO schema_migrations (version, description) 
VALUES ('001', 'Create write database and initial schema')
ON CONFLICT (version) DO NOTHING;