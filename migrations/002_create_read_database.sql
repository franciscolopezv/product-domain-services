-- Migration: 002_create_read_database.sql
-- Description: Create read database and initial schema for products query service
-- Date: 2025-11-04

-- Create the read database if it doesn't exist
SELECT 'CREATE DATABASE products_read_db'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'products_read_db')\gexec

-- Connect to the read database for schema creation
\c products_read_db;

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Products projection table (Query side - CQRS Read Model)
CREATE TABLE IF NOT EXISTS products_projection (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE,
    last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for query performance
CREATE INDEX IF NOT EXISTS idx_products_projection_name ON products_projection(name);
CREATE INDEX IF NOT EXISTS idx_products_projection_created_at ON products_projection(created_at);
CREATE INDEX IF NOT EXISTS idx_products_projection_last_updated ON products_projection(last_updated);

-- Full-text search index for product names and descriptions
CREATE INDEX IF NOT EXISTS idx_products_projection_search 
ON products_projection 
USING gin(to_tsvector('english', coalesce(name, '') || ' ' || coalesce(description, '')));

-- Processed events table (for idempotency)
CREATE TABLE IF NOT EXISTS processed_events (
    event_id UUID PRIMARY KEY,
    event_type VARCHAR(100) NOT NULL,
    aggregate_id UUID NOT NULL,
    processed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for processed events
CREATE INDEX IF NOT EXISTS idx_processed_events_aggregate_id ON processed_events(aggregate_id);
CREATE INDEX IF NOT EXISTS idx_processed_events_type ON processed_events(event_type);
CREATE INDEX IF NOT EXISTS idx_processed_events_processed_at ON processed_events(processed_at);

-- Projection state table (for tracking projection progress)
CREATE TABLE IF NOT EXISTS projection_state (
    projection_name VARCHAR(100) PRIMARY KEY,
    last_processed_offset VARCHAR(100),
    last_processed_timestamp TIMESTAMP WITH TIME ZONE,
    total_events_processed BIGINT DEFAULT 0,
    last_event_id UUID,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Initialize projection state
INSERT INTO projection_state (projection_name, total_events_processed)
VALUES ('products_projection', 0)
ON CONFLICT (projection_name) DO NOTHING;

-- Comments for documentation
COMMENT ON TABLE products_projection IS 'Denormalized product data optimized for queries (read side)';
COMMENT ON TABLE processed_events IS 'Tracks processed events to ensure idempotency';
COMMENT ON TABLE projection_state IS 'Tracks the state and progress of event projections';
COMMENT ON COLUMN products_projection.last_updated IS 'Timestamp when this projection was last updated from an event';
COMMENT ON COLUMN processed_events.event_id IS 'Unique identifier of the processed event';
COMMENT ON COLUMN projection_state.last_processed_offset IS 'Last Kafka offset processed by this projection';
COMMENT ON COLUMN projection_state.total_events_processed IS 'Total number of events processed by this projection';

-- Insert migration record
CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(50) PRIMARY KEY,
    description TEXT,
    applied_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

INSERT INTO schema_migrations (version, description) 
VALUES ('002', 'Create read database and initial schema')
ON CONFLICT (version) DO NOTHING;