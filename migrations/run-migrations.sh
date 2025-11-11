#!/bin/bash

# Products Microservice - Database Migration Runner
# This script runs database migrations against a PostgreSQL instance

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration from environment variables
POSTGRES_HOST="${POSTGRES_HOST:-postgres}"
POSTGRES_PORT="${POSTGRES_PORT:-5432}"
POSTGRES_USER="${POSTGRES_USER:-postgres}"
POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-postgres}"
POSTGRES_DB="${POSTGRES_DB:-postgres}"

# Migration directory
MIGRATION_DIR="/migrations"

# Helper functions
print_header() {
    echo -e "${BLUE}=== $1 ===${NC}"
}

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

print_info() {
    echo -e "${BLUE}ℹ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠ $1${NC}"
}

# Wait for PostgreSQL to be ready
wait_for_postgres() {
    print_info "Waiting for PostgreSQL at $POSTGRES_HOST:$POSTGRES_PORT..."
    
    local timeout=60
    local count=0
    
    while [ $count -lt $timeout ]; do
        if PGPASSWORD="$POSTGRES_PASSWORD" pg_isready -h "$POSTGRES_HOST" -p "$POSTGRES_PORT" -U "$POSTGRES_USER" > /dev/null 2>&1; then
            print_success "PostgreSQL is ready"
            return 0
        fi
        
        count=$((count + 1))
        sleep 1
    done
    
    print_error "PostgreSQL is not ready after ${timeout} seconds"
    return 1
}

# Check if migration has been applied
is_migration_applied() {
    local version=$1
    local db_name=$2
    
    local result=$(PGPASSWORD="$POSTGRES_PASSWORD" psql -h "$POSTGRES_HOST" -p "$POSTGRES_PORT" -U "$POSTGRES_USER" -d "$db_name" -t -c "
        SELECT COUNT(*) FROM information_schema.tables 
        WHERE table_name = 'schema_migrations' AND table_schema = 'public';
    " 2>/dev/null | tr -d ' ' || echo "0")
    
    if [ "$result" = "0" ]; then
        return 1  # Table doesn't exist, migration not applied
    fi
    
    local applied=$(PGPASSWORD="$POSTGRES_PASSWORD" psql -h "$POSTGRES_HOST" -p "$POSTGRES_PORT" -U "$POSTGRES_USER" -d "$db_name" -t -c "
        SELECT COUNT(*) FROM schema_migrations WHERE version = '$version';
    " 2>/dev/null | tr -d ' ' || echo "0")
    
    [ "$applied" = "1" ]
}

# Run a single migration
run_migration() {
    local migration_file=$1
    local version=$(basename "$migration_file" .sql | cut -d'_' -f1)
    
    print_info "Running migration: $(basename "$migration_file")"
    
    # First, try to run against the default database to create databases
    if PGPASSWORD="$POSTGRES_PASSWORD" psql -h "$POSTGRES_HOST" -p "$POSTGRES_PORT" -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f "$migration_file" > /dev/null 2>&1; then
        print_success "Migration $(basename "$migration_file") completed successfully"
        return 0
    else
        print_error "Migration $(basename "$migration_file") failed"
        return 1
    fi
}

# Run all migrations
run_all_migrations() {
    print_header "Running Database Migrations"
    
    if [ ! -d "$MIGRATION_DIR" ]; then
        print_error "Migration directory $MIGRATION_DIR not found"
        return 1
    fi
    
    local migration_files=$(find "$MIGRATION_DIR" -name "*.sql" | sort)
    
    if [ -z "$migration_files" ]; then
        print_warning "No migration files found in $MIGRATION_DIR"
        return 0
    fi
    
    local success_count=0
    local total_count=0
    
    for migration_file in $migration_files; do
        total_count=$((total_count + 1))
        
        if run_migration "$migration_file"; then
            success_count=$((success_count + 1))
        else
            print_error "Failed to run migration: $(basename "$migration_file")"
            # Continue with other migrations instead of failing completely
        fi
    done
    
    print_info "Migrations completed: $success_count/$total_count successful"
    
    if [ $success_count -eq $total_count ]; then
        return 0
    else
        return 1
    fi
}

# Verify database setup
verify_setup() {
    print_header "Verifying Database Setup"
    
    # Check if write database exists and has tables
    local write_db_exists=$(PGPASSWORD="$POSTGRES_PASSWORD" psql -h "$POSTGRES_HOST" -p "$POSTGRES_PORT" -U "$POSTGRES_USER" -d "$POSTGRES_DB" -t -c "
        SELECT COUNT(*) FROM pg_database WHERE datname = 'products_write_db';
    " 2>/dev/null | tr -d ' ' || echo "0")
    
    if [ "$write_db_exists" = "1" ]; then
        print_success "Write database (products_write_db) exists"
        
        local write_tables=$(PGPASSWORD="$POSTGRES_PASSWORD" psql -h "$POSTGRES_HOST" -p "$POSTGRES_PORT" -U "$POSTGRES_USER" -d "products_write_db" -t -c "
            SELECT COUNT(*) FROM information_schema.tables 
            WHERE table_schema = 'public' AND table_name IN ('products_catalog', 'product_events');
        " 2>/dev/null | tr -d ' ' || echo "0")
        
        if [ "$write_tables" = "2" ]; then
            print_success "Write database tables verified"
        else
            print_warning "Write database tables missing or incomplete"
        fi
    else
        print_error "Write database (products_write_db) does not exist"
    fi
    
    # Check if read database exists and has tables
    local read_db_exists=$(PGPASSWORD="$POSTGRES_PASSWORD" psql -h "$POSTGRES_HOST" -p "$POSTGRES_PORT" -U "$POSTGRES_USER" -d "$POSTGRES_DB" -t -c "
        SELECT COUNT(*) FROM pg_database WHERE datname = 'products_read_db';
    " 2>/dev/null | tr -d ' ' || echo "0")
    
    if [ "$read_db_exists" = "1" ]; then
        print_success "Read database (products_read_db) exists"
        
        local read_tables=$(PGPASSWORD="$POSTGRES_PASSWORD" psql -h "$POSTGRES_HOST" -p "$POSTGRES_PORT" -U "$POSTGRES_USER" -d "products_read_db" -t -c "
            SELECT COUNT(*) FROM information_schema.tables 
            WHERE table_schema = 'public' AND table_name IN ('products_projection', 'processed_events', 'projection_state');
        " 2>/dev/null | tr -d ' ' || echo "0")
        
        if [ "$read_tables" = "3" ]; then
            print_success "Read database tables verified"
        else
            print_warning "Read database tables missing or incomplete"
        fi
    else
        print_error "Read database (products_read_db) does not exist"
    fi
}

# Show connection info
show_connection_info() {
    print_header "Database Connection Information"
    echo "Host: $POSTGRES_HOST"
    echo "Port: $POSTGRES_PORT"
    echo "User: $POSTGRES_USER"
    echo "Default Database: $POSTGRES_DB"
    echo ""
    echo "Target Databases:"
    echo "  - products_write_db (Command Service)"
    echo "  - products_read_db (Query Service)"
}

# Main function
main() {
    case "${1:-migrate}" in
        "migrate")
            show_connection_info
            wait_for_postgres
            run_all_migrations
            verify_setup
            print_success "Migration process completed!"
            ;;
        "verify")
            wait_for_postgres
            verify_setup
            ;;
        "info")
            show_connection_info
            ;;
        "wait")
            wait_for_postgres
            ;;
        "help"|"-h"|"--help")
            echo "Usage: $0 [migrate|verify|info|wait|help]"
            echo ""
            echo "Commands:"
            echo "  migrate - Run all migrations (default)"
            echo "  verify  - Verify database setup"
            echo "  info    - Show connection information"
            echo "  wait    - Wait for PostgreSQL to be ready"
            echo "  help    - Show this help message"
            echo ""
            echo "Environment Variables:"
            echo "  POSTGRES_HOST     - PostgreSQL host (default: postgres)"
            echo "  POSTGRES_PORT     - PostgreSQL port (default: 5432)"
            echo "  POSTGRES_USER     - PostgreSQL user (default: postgres)"
            echo "  POSTGRES_PASSWORD - PostgreSQL password (default: postgres)"
            echo "  POSTGRES_DB       - Default database (default: postgres)"
            ;;
        *)
            print_error "Unknown command: $1"
            echo "Run '$0 help' for usage information"
            exit 1
            ;;
    esac
}

# Run main function
main "$@"