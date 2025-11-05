-- Migration: Create processed_events table for idempotent event processing
-- This table tracks which events have been processed to prevent duplicate processing

CREATE TABLE IF NOT EXISTS processed_events (
    event_id UUID PRIMARY KEY,
    event_type VARCHAR(100) NOT NULL,
    aggregate_id UUID NOT NULL,
    processed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for efficient lookups by event_id (already covered by PRIMARY KEY)
-- Index for cleanup operations by processed_at
CREATE INDEX idx_processed_events_processed_at ON processed_events(processed_at);

-- Index for querying by aggregate_id if needed
CREATE INDEX idx_processed_events_aggregate_id ON processed_events(aggregate_id);

-- Add a comment to document the table purpose
COMMENT ON TABLE processed_events IS 'Tracks processed events for idempotent event processing in the query service';
COMMENT ON COLUMN processed_events.event_id IS 'Unique identifier of the processed event';
COMMENT ON COLUMN processed_events.event_type IS 'Type of the event (e.g., ProductCreated)';
COMMENT ON COLUMN processed_events.aggregate_id IS 'ID of the aggregate the event relates to';
COMMENT ON COLUMN processed_events.processed_at IS 'Timestamp when the event was successfully processed';