#!/bin/bash
set -e

echo "Creating databases for products microservice..."

# Create the write database
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    CREATE DATABASE products_write_db;
    GRANT ALL PRIVILEGES ON DATABASE products_write_db TO postgres;
EOSQL

# Create the read database
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    CREATE DATABASE products_read_db;
    GRANT ALL PRIVILEGES ON DATABASE products_read_db TO postgres;
EOSQL

echo "Databases created successfully!"

# Initialize write database schema
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "products_write_db" <<-EOSQL
    -- Products Write Database Schema
    CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
    
    CREATE TABLE IF NOT EXISTS products_catalog (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name VARCHAR(255) NOT NULL,
        description TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        version INTEGER DEFAULT 1
    );

    CREATE INDEX IF NOT EXISTS idx_products_catalog_created_at ON products_catalog(created_at);
    CREATE INDEX IF NOT EXISTS idx_products_catalog_name ON products_catalog(name);
EOSQL

# Initialize read database schema
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "products_read_db" <<-EOSQL
    -- Products Read Database Schema
    CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
    
    CREATE TABLE IF NOT EXISTS products_projection (
        id UUID PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        created_at TIMESTAMP WITH TIME ZONE,
        last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_products_projection_name ON products_projection(name);
    CREATE INDEX IF NOT EXISTS idx_products_projection_created_at ON products_projection(created_at);
EOSQL

echo "Database schemas initialized successfully!"