#!/bin/bash

# Products Command Service gRPC Test Script
# This script provides easy commands to test the gRPC service

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
GRPC_HOST="localhost:50051"
PROTO_FILE="products.proto"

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

print_warning() {
    echo -e "${YELLOW}⚠ $1${NC}"
}

# Check prerequisites
check_prerequisites() {
    print_header "Checking Prerequisites"
    
    if ! command -v grpcurl &> /dev/null; then
        print_error "grpcurl is not installed. Please install it first:"
        echo "  macOS: brew install grpcurl"
        echo "  Or download from: https://github.com/fullstorydev/grpcurl/releases"
        exit 1
    fi
    print_success "grpcurl is installed"
    
    if ! command -v docker compose &> /dev/null; then
        print_error "docker compose is not installed"
        exit 1
    fi
    print_success "docker compose is installed"
    
    if [ ! -f "$PROTO_FILE" ]; then
        print_error "Proto file $PROTO_FILE not found"
        exit 1
    fi
    print_success "Proto file found"
}

# Check if services are running
check_services() {
    print_header "Checking Services"
    
    # Check if containers are running
    if ! docker compose ps | grep -q "products-command-service.*Up"; then
        print_error "Products Command Service is not running"
        print_warning "Run: docker compose up -d"
        exit 1
    fi
    print_success "Products Command Service is running"
    
    # Check health endpoint
    if curl -s http://localhost:8080/health > /dev/null; then
        print_success "Health endpoint is responding"
    else
        print_warning "Health endpoint is not responding yet"
    fi
    
    # Check gRPC port
    if nc -z localhost 50051 2>/dev/null; then
        print_success "gRPC port 50051 is open"
    else
        print_error "gRPC port 50051 is not accessible"
        exit 1
    fi
}

# Test valid product creation
test_valid_product() {
    print_header "Testing Valid Product Creation"
    
    echo "Creating product with name and description..."
    grpcurl -plaintext \
        -proto "$PROTO_FILE" \
        -d '{
            "name": "Test Product from Script",
            "description": "This product was created by the test script"
        }' \
        "$GRPC_HOST" \
        products.ProductsCommandService/CreateProduct
    
    echo ""
    echo "Creating product without description..."
    grpcurl -plaintext \
        -proto "$PROTO_FILE" \
        -d '{
            "name": "Product Without Description"
        }' \
        "$GRPC_HOST" \
        products.ProductsCommandService/CreateProduct
}

# Test validation errors
test_validation_errors() {
    print_header "Testing Validation Errors"
    
    echo "Testing empty name (should fail)..."
    grpcurl -plaintext \
        -proto "$PROTO_FILE" \
        -d '{
            "name": "",
            "description": "This should fail"
        }' \
        "$GRPC_HOST" \
        products.ProductsCommandService/CreateProduct || true
    
    echo ""
    echo "Testing name too long (should fail)..."
    LONG_NAME=$(printf 'a%.0s' {1..300})
    grpcurl -plaintext \
        -proto "$PROTO_FILE" \
        -d "{
            \"name\": \"$LONG_NAME\",
            \"description\": \"This should fail\"
        }" \
        "$GRPC_HOST" \
        products.ProductsCommandService/CreateProduct || true
    
    echo ""
    echo "Testing description too long (should fail)..."
    LONG_DESC=$(printf 'a%.0s' {1..1100})
    grpcurl -plaintext \
        -proto "$PROTO_FILE" \
        -d "{
            \"name\": \"Valid Name\",
            \"description\": \"$LONG_DESC\"
        }" \
        "$GRPC_HOST" \
        products.ProductsCommandService/CreateProduct || true
}

# Create multiple products for load testing
test_multiple_products() {
    print_header "Creating Multiple Products"
    
    for i in {1..5}; do
        echo "Creating product $i..."
        grpcurl -plaintext \
            -proto "$PROTO_FILE" \
            -d "{
                \"name\": \"Batch Product $i\",
                \"description\": \"Product number $i created in batch\"
            }" \
            "$GRPC_HOST" \
            products.ProductsCommandService/CreateProduct
        echo ""
    done
}

# Check database for created products
check_database() {
    print_header "Checking Database"
    
    echo "Querying products from database..."
    docker compose exec -T postgres psql -U postgres -d products_write_db -c "
        SELECT id, name, description, created_at 
        FROM products_catalog 
        ORDER BY created_at DESC 
        LIMIT 10;
    "
}

# Check Kafka events
check_kafka_events() {
    print_header "Checking Kafka Events"
    
    echo "Recent events in products_events topic:"
    echo "(Press Ctrl+C to stop consuming)"
    
    timeout 10s docker compose exec kafka kafka-console-consumer \
        --bootstrap-server localhost:9092 \
        --topic products_events \
        --from-beginning \
        --property print.headers=true \
        --property print.timestamp=true \
        --max-messages 10 || true
}

# Show service logs
show_logs() {
    print_header "Service Logs (last 20 lines)"
    docker compose logs --tail=20 products-command
}

# Main menu
show_menu() {
    echo ""
    print_header "Products Command Service Test Menu"
    echo "1. Check prerequisites and services"
    echo "2. Test valid product creation"
    echo "3. Test validation errors"
    echo "4. Create multiple products"
    echo "5. Check database"
    echo "6. Check Kafka events"
    echo "7. Show service logs"
    echo "8. Run all tests"
    echo "9. Exit"
    echo ""
}

# Run all tests
run_all_tests() {
    check_prerequisites
    check_services
    test_valid_product
    echo ""
    test_validation_errors
    echo ""
    test_multiple_products
    echo ""
    check_database
    echo ""
    print_success "All tests completed!"
}

# Main script logic
if [ $# -eq 0 ]; then
    # Interactive mode
    while true; do
        show_menu
        read -p "Choose an option (1-9): " choice
        case $choice in
            1) check_prerequisites && check_services ;;
            2) test_valid_product ;;
            3) test_validation_errors ;;
            4) test_multiple_products ;;
            5) check_database ;;
            6) check_kafka_events ;;
            7) show_logs ;;
            8) run_all_tests ;;
            9) echo "Goodbye!"; exit 0 ;;
            *) print_error "Invalid option. Please choose 1-9." ;;
        esac
        echo ""
        read -p "Press Enter to continue..."
    done
else
    # Command line mode
    case $1 in
        "check") check_prerequisites && check_services ;;
        "test") test_valid_product ;;
        "validate") test_validation_errors ;;
        "batch") test_multiple_products ;;
        "db") check_database ;;
        "kafka") check_kafka_events ;;
        "logs") show_logs ;;
        "all") run_all_tests ;;
        *) 
            echo "Usage: $0 [check|test|validate|batch|db|kafka|logs|all]"
            echo "Or run without arguments for interactive mode"
            exit 1
            ;;
    esac
fi