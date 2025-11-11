# Products Microservice

A CQRS-based microservice system for managing product catalog operations with separate command and query services.

## Table of Contents

- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Services](#services)
- [Testing the Services](#testing-the-services)
  - [Testing gRPC Endpoints](#testing-grpc-endpoints-command-service)
  - [Testing GraphQL Endpoints](#testing-graphql-endpoints-query-service)
  - [End-to-End Testing](#end-to-end-testing-flow)
- [Development](#development)
- [Quick Reference](#quick-reference)
- [Troubleshooting](#troubleshooting)
- [Additional Resources](#additional-resources)

## Architecture

This system implements Command Query Responsibility Segregation (CQRS) with event sourcing:

- **Products Command Service**: Handles write operations via gRPC
- **Products Query Service**: Handles read operations via GraphQL and event projection
- **Event-driven communication**: Uses Kafka for eventual consistency

## Project Structure

```
├── products-command/          # Command service (gRPC server)
├── products-query/           # Query service (GraphQL + Event projector)
├── scripts/                  # Database initialization scripts
├── docker-compose.yml        # Docker orchestration
├── .env                     # Environment configuration
└── README.md               # This file
```

## Prerequisites

- Docker and Docker Compose
- Node.js 18+ (for local development)

## Quick Start

1. Copy environment configuration:
   ```bash
   cp .env.example .env
   ```

2. Start the entire system:
   ```bash
   docker-compose up -d
   ```

3. Check service health:
   ```bash
   # Command service health
   curl http://localhost:8080/health
   
   # Query service health
   curl http://localhost:4001/health
   ```

4. **Test the system**: 
   - 🚀 Quick start: [QUICK_START_TESTING.md](QUICK_START_TESTING.md) (5 minutes)
   - 📖 Detailed examples: [TESTING_EXAMPLES.md](TESTING_EXAMPLES.md)
   - 📊 Complete overview: [TESTING_OVERVIEW.md](TESTING_OVERVIEW.md)

## Services

### Products Command Service
- **Port**: 50051 (gRPC)
- **Database**: products_write_db (PostgreSQL)
- **Purpose**: Handle product creation commands

### Products Query Service
- **Port**: 4000 (GraphQL)
- **Database**: products_read_db (PostgreSQL)
- **Purpose**: Handle product queries and event projection

### Infrastructure Services
- **PostgreSQL**: Port 5432 (both write and read databases)
- **Kafka**: Port 9092
- **Zookeeper**: Port 2181

## Testing the Services

### Testing gRPC Endpoints (Command Service)

The command service exposes gRPC endpoints for write operations. You can test them using `grpcurl` or the provided test script.

#### Prerequisites

Install grpcurl:
```bash
# macOS
brew install grpcurl

# Linux
# Download from https://github.com/fullstorydev/grpcurl/releases
```

#### Using the Test Script (Recommended)

We provide an interactive test script that makes testing easy:

```bash
# Interactive mode with menu
./test-grpc.sh

# Or run specific tests directly
./test-grpc.sh check      # Check prerequisites and services
./test-grpc.sh test       # Test valid product creation
./test-grpc.sh validate   # Test validation errors
./test-grpc.sh batch      # Create multiple products
./test-grpc.sh db         # Check database
./test-grpc.sh kafka      # Check Kafka events
./test-grpc.sh all        # Run all tests
```

#### Manual gRPC Testing

**1. Create a Product:**
```bash
grpcurl -plaintext \
  -proto products.proto \
  -d '{
    "name": "Wireless Mouse",
    "description": "Ergonomic wireless mouse with USB receiver"
  }' \
  localhost:50051 \
  products.ProductsCommandService/CreateProduct
```

**Expected Response:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "Wireless Mouse",
  "description": "Ergonomic wireless mouse with USB receiver",
  "createdAt": "2023-11-05T10:30:00Z"
}
```

**2. Create Product Without Description:**
```bash
grpcurl -plaintext \
  -proto products.proto \
  -d '{"name": "USB Cable"}' \
  localhost:50051 \
  products.ProductsCommandService/CreateProduct
```

**3. Test Validation (Empty Name - Should Fail):**
```bash
grpcurl -plaintext \
  -proto products.proto \
  -d '{"name": "", "description": "Invalid product"}' \
  localhost:50051 \
  products.ProductsCommandService/CreateProduct
```

**Expected Error:**
```json
{
  "code": "InvalidArgument",
  "message": "Product name is required and cannot be empty"
}
```

**4. Check Health Endpoint:**
```bash
curl http://localhost:8080/health
```

**Expected Response:**
```json
{
  "status": "healthy",
  "timestamp": "2023-11-05T10:30:00.000Z",
  "services": {
    "database": {
      "status": "healthy",
      "message": "Database connection is healthy"
    },
    "kafka": {
      "status": "healthy",
      "message": "Kafka producer is connected"
    }
  }
}
```

### Testing GraphQL Endpoints (Query Service)

The query service exposes GraphQL endpoints for read operations.

#### Using the Test Script (Recommended)

```bash
# Test health and federation endpoints
./test-health-endpoints.sh
```

#### Manual GraphQL Testing

**1. Query a Product by ID:**

Using curl:
```bash
curl -X POST http://localhost:4001/graphql \
  -H "Content-Type: application/json" \
  -d '{
    "query": "query GetProduct($id: ID!) { product(id: $id) { id name description } }",
    "variables": {"id": "550e8400-e29b-41d4-a716-446655440000"}
  }'
```

Using GraphQL Playground or Apollo Studio:
```graphql
query GetProduct($id: ID!) {
  product(id: $id) {
    id
    name
    description
  }
}

# Variables:
{
  "id": "550e8400-e29b-41d4-a716-446655440000"
}
```

**Expected Response:**
```json
{
  "data": {
    "product": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "Wireless Mouse",
      "description": "Ergonomic wireless mouse with USB receiver"
    }
  }
}
```

**2. Query Non-Existent Product:**
```bash
curl -X POST http://localhost:4001/graphql \
  -H "Content-Type: application/json" \
  -d '{
    "query": "query { product(id: \"00000000-0000-0000-0000-000000000000\") { id name } }"
  }'
```

**Expected Response:**
```json
{
  "data": {
    "product": null
  }
}
```

**3. Test Federation Reference Resolution:**
```bash
curl -X POST http://localhost:4001/graphql \
  -H "Content-Type: application/json" \
  -d '{
    "query": "query($_representations: [_Any!]!) { _entities(representations: $_representations) { ... on Product { id name description } } }",
    "variables": {
      "_representations": [
        {
          "__typename": "Product",
          "id": "550e8400-e29b-41d4-a716-446655440000"
        }
      ]
    }
  }'
```

**4. Check Health Endpoint:**
```bash
curl http://localhost:4001/health
```

**Expected Response:**
```json
{
  "status": "healthy",
  "timestamp": "2023-11-05T10:30:00.000Z",
  "services": {
    "database": {
      "status": "healthy",
      "message": "Database connection is healthy"
    },
    "eventProjector": {
      "status": "healthy",
      "message": "Event projector is running",
      "consumerGroupId": "products-query-group"
    }
  }
}
```

**5. Check Federation Service Endpoint:**
```bash
curl http://localhost:4001/_service
```

**Expected Response:**
```json
{
  "sdl": "type Product @key(fields: \"id\") {\n  id: ID!\n  name: String\n  description: String\n}\n\ntype Query {\n  product(id: ID!): Product\n}"
}
```

### End-to-End Testing Flow

Test the complete CQRS flow from command to query:

```bash
# 1. Create a product via gRPC (Command Service)
PRODUCT_ID=$(grpcurl -plaintext \
  -proto products.proto \
  -d '{"name": "Test Product", "description": "E2E Test"}' \
  localhost:50051 \
  products.ProductsCommandService/CreateProduct | jq -r '.id')

echo "Created product with ID: $PRODUCT_ID"

# 2. Wait for event projection (give it a few seconds)
sleep 3

# 3. Query the product via GraphQL (Query Service)
curl -X POST http://localhost:4001/graphql \
  -H "Content-Type: application/json" \
  -d "{
    \"query\": \"query { product(id: \\\"$PRODUCT_ID\\\") { id name description } }\"
  }" | jq .

# 4. Verify the product appears in the read database
docker compose exec postgres psql -U postgres -d products_read_db \
  -c "SELECT * FROM products_projection WHERE id = '$PRODUCT_ID';"
```

### Automated Testing

Run the automated test suites:

```bash
# Test command service
cd products-command
npm test

# Test query service
cd products-query
npm test

# Run specific test suites
npm test -- tests/integration/grpc-server.integration.test.ts
npm test -- tests/integration/health-endpoints.integration.test.ts
```

## Development

Each service can be developed independently. See the respective service directories for specific development instructions.

## Environment Variables

Key environment variables are defined in `.env`:

- Database connection strings
- Kafka broker configuration
- Service ports and hosts
- Logging and performance settings

## Database Schema

The system uses two separate databases:

- **products_write_db**: Optimized for write operations
- **products_read_db**: Optimized for read operations and projections

Database schemas are automatically initialized via the `scripts/init-databases.sh` script.

##
 Quick Reference

### Service Endpoints

| Service | Type | Endpoint | Port |
|---------|------|----------|------|
| Command Service | gRPC | localhost:50051 | 50051 |
| Command Health | HTTP | http://localhost:8080/health | 8080 |
| Query Service | GraphQL | http://localhost:4001/graphql | 4001 |
| Query Health | HTTP | http://localhost:4001/health | 4001 |
| Federation SDL | HTTP | http://localhost:4001/_service | 4001 |

### Common Commands

```bash
# Start all services
docker compose up -d

# Stop all services
docker compose down

# View logs
docker compose logs -f products-command
docker compose logs -f products-query

# Restart a service
docker compose restart products-command
docker compose restart products-query

# Check service status
docker compose ps

# Access PostgreSQL
docker compose exec postgres psql -U postgres -d products_write_db
docker compose exec postgres psql -U postgres -d products_read_db

# Check Kafka topics
docker compose exec kafka kafka-topics --list --bootstrap-server localhost:9092

# Consume Kafka events
docker compose exec kafka kafka-console-consumer \
  --bootstrap-server localhost:9092 \
  --topic products_events \
  --from-beginning

# Run database migrations
./migrate.sh

# Clean up everything (including volumes)
docker compose down -v
```

### Troubleshooting

**Services not starting:**
```bash
# Check logs for errors
docker compose logs

# Ensure ports are not in use
lsof -i :50051  # gRPC port
lsof -i :4001   # GraphQL port
lsof -i :5432   # PostgreSQL port
lsof -i :9092   # Kafka port
```

**Database connection issues:**
```bash
# Check if PostgreSQL is running
docker compose ps postgres

# Test database connection
docker compose exec postgres psql -U postgres -c "SELECT 1;"

# Run migrations
./migrate.sh
```

**Kafka connection issues:**
```bash
# Check if Kafka is running
docker compose ps kafka zookeeper

# Check Kafka logs
docker compose logs kafka

# Verify topics exist
docker compose exec kafka kafka-topics --list --bootstrap-server localhost:9092
```

**Event projection not working:**
```bash
# Check query service logs
docker compose logs products-query

# Verify Kafka consumer is running
curl http://localhost:4001/health | jq .services.eventProjector

# Check if events are being published
docker compose exec kafka kafka-console-consumer \
  --bootstrap-server localhost:9092 \
  --topic products_events \
  --from-beginning \
  --max-messages 10
```

## Additional Resources

### Documentation

- [Testing Overview](TESTING_OVERVIEW.md) - Visual guide to testing ecosystem
- [Quick Start Testing](QUICK_START_TESTING.md) - Get started testing in 5 minutes
- [Testing Examples](TESTING_EXAMPLES.md) - Detailed testing scenarios
- [Testing Summary](TESTING_SUMMARY.md) - Complete testing overview
- [Testing Guide](TESTING_GUIDE.md) - Automated testing and CI/CD
- [Migration Guide](MIGRATION_GUIDE.md) - Database migration instructions

### Service Documentation

- [Products Command Service README](products-command/README.md)
- [Products Query Service README](products-query/README.md)
- [Health Endpoints Documentation](products-query/HEALTH_ENDPOINTS.md)

### Technical Specifications

- [Proto File](products.proto) - gRPC service definitions
