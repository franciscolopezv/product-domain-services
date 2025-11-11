#!/bin/bash

# Products Microservice - Migration Helper Script
# This script helps run database migrations against external PostgreSQL

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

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

# Default configuration
DB_HOST="${DB_HOST:-postgres}"
DB_PORT="${DB_PORT:-5432}"
DB_USER="${DB_USER:-postgres}"
DB_PASSWORD="${DB_PASSWORD:-postgres}"
DB_NAME="${DB_NAME:-postgres}"

# Show usage
show_usage() {
    echo "Usage: $0 [migrate|verify|info|build|help] [options]"
    echo ""
    echo "Commands:"
    echo "  migrate - Run database migrations"
    echo "  verify  - Verify database setup"
    echo "  info    - Show connection information"
    echo "  build   - Build migration Docker image"
    echo "  help    - Show this help message"
    echo ""
    echo "Environment Variables:"
    echo "  DB_HOST     - PostgreSQL host (default: postgres)"
    echo "  DB_PORT     - PostgreSQL port (default: 5432)"
    echo "  DB_USER     - PostgreSQL user (default: postgres)"
    echo "  DB_PASSWORD - PostgreSQL password (default: postgres)"
    echo "  DB_NAME     - Default database (default: postgres)"
    echo ""
    echo "Examples:"
    echo "  $0 migrate                                    # Run migrations with defaults"
    echo "  DB_HOST=my-postgres $0 migrate               # Run with custom host"
    echo "  DB_PASSWORD=secret $0 verify                 # Verify with custom password"
    echo "  $0 build                                      # Build migration image"
}

# Build migration image
build_image() {
    print_header "Building Migration Image"
    
    if docker build -t products-db-migrations ./migrations; then
        print_success "Migration image built successfully"
    else
        print_error "Failed to build migration image"
        exit 1
    fi
}

# Run migrations
run_migrations() {
    print_header "Running Database Migrations"
    
    print_info "Target PostgreSQL: $DB_HOST:$DB_PORT"
    print_info "Database: $DB_NAME"
    print_info "User: $DB_USER"
    
    # Build image if it doesn't exist
    if ! docker image inspect products-db-migrations > /dev/null 2>&1; then
        print_info "Migration image not found, building..."
        build_image
    fi
    
    # Run migration container
    if docker run --rm \
        --network platform-infrastructure \
        -e POSTGRES_HOST="$DB_HOST" \
        -e POSTGRES_PORT="$DB_PORT" \
        -e POSTGRES_USER="$DB_USER" \
        -e POSTGRES_PASSWORD="$DB_PASSWORD" \
        -e POSTGRES_DB="$DB_NAME" \
        products-db-migrations migrate; then
        print_success "Migrations completed successfully"
    else
        print_error "Migration failed"
        exit 1
    fi
}

# Verify setup
verify_setup() {
    print_header "Verifying Database Setup"
    
    # Build image if it doesn't exist
    if ! docker image inspect products-db-migrations > /dev/null 2>&1; then
        print_info "Migration image not found, building..."
        build_image
    fi
    
    # Run verification
    if docker run --rm \
        --network platform-infrastructure \
        -e POSTGRES_HOST="$DB_HOST" \
        -e POSTGRES_PORT="$DB_PORT" \
        -e POSTGRES_USER="$DB_USER" \
        -e POSTGRES_PASSWORD="$DB_PASSWORD" \
        -e POSTGRES_DB="$DB_NAME" \
        products-db-migrations verify; then
        print_success "Database verification completed"
    else
        print_error "Database verification failed"
        exit 1
    fi
}

# Show connection info
show_info() {
    print_header "Database Connection Information"
    echo "Host: $DB_HOST"
    echo "Port: $DB_PORT"
    echo "User: $DB_USER"
    echo "Password: $(echo "$DB_PASSWORD" | sed 's/./*/g')"
    echo "Default Database: $DB_NAME"
    echo ""
    echo "Target Databases:"
    echo "  - products_write_db (Command Service)"
    echo "  - products_read_db (Query Service)"
    echo ""
    echo "Connection Strings:"
    echo "  Write: postgresql://$DB_USER:***@$DB_HOST:$DB_PORT/products_write_db"
    echo "  Read:  postgresql://$DB_USER:***@$DB_HOST:$DB_PORT/products_read_db"
}

# Check prerequisites
check_prerequisites() {
    if ! command -v docker &> /dev/null; then
        print_error "Docker is not installed or not in PATH"
        exit 1
    fi
    
    # Check if platform-infrastructure network exists
    if ! docker network ls | grep -q platform-infrastructure; then
        print_error "Network 'platform-infrastructure' does not exist"
        print_info "Create it with: docker network create platform-infrastructure"
        exit 1
    fi
}

# Main function
main() {
    case "${1:-help}" in
        "migrate")
            check_prerequisites
            run_migrations
            ;;
        "verify")
            check_prerequisites
            verify_setup
            ;;
        "info")
            show_info
            ;;
        "build")
            check_prerequisites
            build_image
            ;;
        "help"|"-h"|"--help")
            show_usage
            ;;
        *)
            print_error "Unknown command: $1"
            echo ""
            show_usage
            exit 1
            ;;
    esac
}

# Run main function
main "$@"