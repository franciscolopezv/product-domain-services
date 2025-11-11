# Database Migration Guide

This guide explains how to set up and run database migrations for the Products Microservice against an external PostgreSQL database running in Docker on the `platform-infrastructure` network.

## Prerequisites

1. **Docker and Docker Compose** installed
2. **External PostgreSQL** running in Docker on `platform-infrastructure` network
3. **Network exists**: `docker network create platform-infrastructure`

## Quick Start

### 1. Configure Database Connection

Create a `.env` file from the template:

```bash
cp .env.example .env
```

Edit `.env` with your PostgreSQL connection details:

```bash
# Database Configuration
DB_HOST=postgres          # Your PostgreSQL container name
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=postgres
```

### 2. Run Migrations

```bash
# Run all migrations (creates databases and schemas)
./migrate.sh migrate

# Or with custom configuration
DB_HOST=my-postgres DB_PASSWORD=secret ./migrate.sh migrate
```

### 3. Verify Setup

```bash
# Verify databases and tables were created
./migrate.sh verify
```

## Migration System Overview

### Files Structure

```
migrations/
├── 001_create_write_database.sql    # Creates write database and schema
├── 002_create_read_database.sql     # Creates read database and schema
├── run-migrations.sh                # Migration runner script
└── Dockerfile                       # Migration container image

migrate.sh                           # Helper script for running migrations
docker-compose.migrations.yml        # Docker compose for migrations
```

### Database Schema

**Write Database (`products_write_db`):**
- `products_catalog` - Main product table for commands
- `product_events` - Event store for event sourcing
- `schema_migrations` - Migration tracking

**Read Database (`products_read_db`):**
- `products_projection` - Denormalized product data for queries
- `processed_events` - Event idempotency tracking
- `projection_state` - Projection progress tracking
- `schema_migrations` - Migration tracking

## Usage

### Basic Commands

```bash
# Run migrations
./migrate.sh migrate

# Verify database setup
./migrate.sh verify

# Show connection information
./migrate.sh info

# Build migration Docker image
./migrate.sh build

# Show help
./migrate.sh help
```

### Environment Variables

You can override database connection settings:

```bash
# Using environment variables
DB_HOST=my-postgres-container ./migrate.sh migrate
DB_PASSWORD=mysecret ./migrate.sh verify

# Or export them
export DB_HOST=my-postgres-container
export DB_PASSWORD=mysecret
./migrate.sh migrate
```

### Docker Compose Method

Alternatively, use docker-compose directly:

```bash
# Run migrations using docker-compose
docker-compose -f docker-compose.migrations.yml --profile migrations run --rm db-migrations

# With custom environment
DB_HOST=my-postgres docker-compose -f docker-compose.migrations.yml --profile migrations run --rm db-migrations
```

## Migration Details

### Migration 001: Write Database

Creates the command side database with:

- **products_catalog**: Main product storage with validation constraints
- **product_events**: Event store for future event sourcing
- **Indexes**: Optimized for write operations
- **Triggers**: Automatic timestamp updates
- **Functions**: Utility functions for data management

### Migration 002: Read Database

Creates the query side database with:

- **products_projection**: Denormalized data for fast queries
- **processed_events**: Ensures event processing idempotency
- **projection_state**: Tracks projection progress and offsets
- **Indexes**: Optimized for read operations including full-text search

## Troubleshooting

### Connection Issues

1. **Network not found**:
   ```bash
   docker network create platform-infrastructure
   ```

2. **PostgreSQL not accessible**:
   ```bash
   # Check if PostgreSQL container is running
   docker ps | grep postgres
   
   # Check network connectivity
   docker run --rm --network platform-infrastructure postgres:15-alpine pg_isready -h postgres -p 5432
   ```

3. **Authentication failed**:
   - Verify `DB_USER` and `DB_PASSWORD` in your `.env` file
   - Check PostgreSQL container environment variables

### Migration Issues

1. **Permission denied**:
   ```bash
   # Ensure user has database creation privileges
   # Connect to PostgreSQL and run:
   ALTER USER postgres CREATEDB;
   ```

2. **Database already exists**:
   - Migrations are idempotent and safe to re-run
   - Use `./migrate.sh verify` to check current state

3. **Migration fails**:
   ```bash
   # Check PostgreSQL logs
   docker logs your-postgres-container
   
   # Run verification to see what's missing
   ./migrate.sh verify
   ```

### Service Connection Issues

After running migrations, update your service configurations:

**docker-compose.yml:**
```yaml
services:
  products-command:
    environment:
      - DATABASE_URL=postgresql://postgres:postgres@postgres:5432/products_write_db
  
  products-query:
    environment:
      - DATABASE_URL=postgresql://postgres:postgres@postgres:5432/products_read_db
```

## Advanced Usage

### Custom Migration Files

To add new migrations:

1. Create a new SQL file: `migrations/003_your_migration.sql`
2. Follow the naming convention: `{number}_{description}.sql`
3. Include migration tracking:
   ```sql
   INSERT INTO schema_migrations (version, description) 
   VALUES ('003', 'Your migration description')
   ON CONFLICT (version) DO NOTHING;
   ```

### Manual Migration Execution

Connect directly to run migrations manually:

```bash
# Connect to PostgreSQL container
docker exec -it your-postgres-container psql -U postgres

# Run specific migration
\i /path/to/migration.sql
```

### Backup Before Migration

```bash
# Backup existing databases (if they exist)
docker exec your-postgres-container pg_dump -U postgres products_write_db > backup_write.sql
docker exec your-postgres-container pg_dump -U postgres products_read_db > backup_read.sql
```

## Integration with Services

After running migrations, your services will connect to:

- **Command Service**: `products_write_db`
- **Query Service**: `products_read_db`

The CQRS architecture ensures:
- Commands write to `products_write_db`
- Events are published to Kafka
- Query service consumes events and updates `products_read_db`
- Queries read from `products_read_db`

## Monitoring

Check migration status:

```bash
# Verify all tables exist
./migrate.sh verify

# Check migration history
docker exec your-postgres-container psql -U postgres -d products_write_db -c "SELECT * FROM schema_migrations;"

# Check table counts
docker exec your-postgres-container psql -U postgres -d products_write_db -c "SELECT COUNT(*) FROM products_catalog;"
docker exec your-postgres-container psql -U postgres -d products_read_db -c "SELECT COUNT(*) FROM products_projection;"
```

This migration system ensures your Products Microservice has the proper database schema for CQRS, event sourcing, and all the comprehensive functionality tested in the test suite.