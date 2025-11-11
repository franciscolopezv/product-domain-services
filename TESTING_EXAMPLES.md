# Testing Examples

This document provides practical examples for testing the Products Microservice system.

## Architecture Overview

```
┌─────────────────┐         ┌──────────────────┐         ┌─────────────────┐
│   gRPC Client   │────────▶│  Command Service │────────▶│  Write Database │
│  (grpcurl/app)  │         │   (Port 50051)   │         │ products_write  │
└─────────────────┘         └──────────────────┘         └─────────────────┘
                                     │
                                     │ Publishes Events
                                     ▼
                            ┌──────────────────┐
                            │      Kafka       │
                            │  products_events │
                            └──────────────────┘
                                     │
                                     │ Consumes Events
                                     ▼
┌─────────────────┐         ┌──────────────────┐         ┌─────────────────┐
│ GraphQL Client  │◀────────│   Query Service  │◀────────│  Read Database  │
│ (curl/browser)  │         │   (Port 4001)    │         │  products_read  │
└─────────────────┘         └──────────────────┘         └─────────────────┘
```

## Test Scenarios

### Scenario 1: Create and Query a Product

**Step 1: Create a product via gRPC**
```bash
grpcurl -plaintext \
  -proto products.proto \
  -d '{
    "name": "Mechanical Keyboard",
    "description": "RGB backlit mechanical keyboard with Cherry MX switches"
  }' \
  localhost:50051 \
  products.ProductsCommandService/CreateProduct
```

**Response:**
```json
{
  "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "name": "Mechanical Keyboard",
  "description": "RGB backlit mechanical keyboard with Cherry MX switches",
  "createdAt": "2023-11-05T10:30:00Z"
}
```

**Step 2: Wait for event projection (2-3 seconds)**
```bash
sleep 3
```

**Step 3: Query the product via GraphQL**
```bash
curl -X POST http://localhost:4001/graphql \
  -H "Content-Type: application/json" \
  -d '{
    "query": "query { product(id: \"a1b2c3d4-e5f6-7890-abcd-ef1234567890\") { id name description } }"
  }' | jq .
```

**Response:**
```json
{
  "data": {
    "product": {
      "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
      "name": "Mechanical Keyboard",
      "description": "RGB backlit mechanical keyboard with Cherry MX switches"
    }
  }
}
```

### Scenario 2: Validation Testing

**Test 1: Empty name (should fail)**
```bash
grpcurl -plaintext \
  -proto products.proto \
  -d '{"name": "", "description": "This should fail"}' \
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

**Test 2: Name too long (should fail)**
```bash
grpcurl -plaintext \
  -proto products.proto \
  -d '{
    "name": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    "description": "Name is over 255 characters"
  }' \
  localhost:50051 \
  products.ProductsCommandService/CreateProduct
```

**Expected Error:**
```json
{
  "code": "InvalidArgument",
  "message": "Product name must not exceed 255 characters"
}
```

**Test 3: Description too long (should fail)**
```bash
# Create a string with 1100 characters
LONG_DESC=$(printf 'a%.0s' {1..1100})

grpcurl -plaintext \
  -proto products.proto \
  -d "{
    \"name\": \"Valid Product Name\",
    \"description\": \"$LONG_DESC\"
  }" \
  localhost:50051 \
  products.ProductsCommandService/CreateProduct
```

**Expected Error:**
```json
{
  "code": "InvalidArgument",
  "message": "Product description must not exceed 1000 characters"
}
```

### Scenario 3: Health Monitoring

**Check Command Service Health**
```bash
curl http://localhost:8080/health | jq .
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

**Check Query Service Health**
```bash
curl http://localhost:4001/health | jq .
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

### Scenario 4: Federation Testing

**Get Federation SDL**
```bash
curl http://localhost:4001/_service | jq .
```

**Expected Response:**
```json
{
  "sdl": "type Product @key(fields: \"id\") {\n  id: ID!\n  name: String\n  description: String\n}\n\ntype Query {\n  product(id: ID!): Product\n}"
}
```

**Test Federation Reference Resolution**
```bash
curl -X POST http://localhost:4001/graphql \
  -H "Content-Type: application/json" \
  -d '{
    "query": "query($_representations: [_Any!]!) { _entities(representations: $_representations) { ... on Product { id name description } } }",
    "variables": {
      "_representations": [
        {
          "__typename": "Product",
          "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
        }
      ]
    }
  }' | jq .
```

### Scenario 5: Batch Operations

**Create Multiple Products**
```bash
for i in {1..5}; do
  echo "Creating product $i..."
  grpcurl -plaintext \
    -proto products.proto \
    -d "{
      \"name\": \"Product $i\",
      \"description\": \"Description for product number $i\"
    }" \
    localhost:50051 \
    products.ProductsCommandService/CreateProduct
  echo ""
done
```

**Wait for projection**
```bash
sleep 5
```

**Query all products from database**
```bash
docker compose exec postgres psql -U postgres -d products_read_db \
  -c "SELECT id, name, description FROM products_projection ORDER BY created_at DESC LIMIT 10;"
```

### Scenario 6: Event Verification

**Monitor Kafka Events in Real-Time**
```bash
docker compose exec kafka kafka-console-consumer \
  --bootstrap-server localhost:9092 \
  --topic products_events \
  --from-beginning \
  --property print.headers=true \
  --property print.timestamp=true
```

**Create a product and watch the event**
```bash
# In another terminal
grpcurl -plaintext \
  -proto products.proto \
  -d '{"name": "Event Test Product", "description": "Testing event flow"}' \
  localhost:50051 \
  products.ProductsCommandService/CreateProduct
```

**Expected Kafka Event:**
```json
{
  "eventType": "ProductCreated",
  "eventId": "evt-123456",
  "aggregateId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "timestamp": "2023-11-05T10:30:00.000Z",
  "data": {
    "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "name": "Event Test Product",
    "description": "Testing event flow",
    "createdAt": "2023-11-05T10:30:00.000Z"
  }
}
```

## Using Test Scripts

### Interactive gRPC Testing

```bash
./test-grpc.sh
```

This will show a menu:
```
=== Products Command Service Test Menu ===
1. Check prerequisites and services
2. Test valid product creation
3. Test validation errors
4. Create multiple products
5. Check database
6. Check Kafka events
7. Show service logs
8. Run all tests
9. Exit
```

### Automated Health Testing

```bash
./test-health-endpoints.sh
```

This will test:
- Health endpoint availability
- Federation service endpoint
- GraphQL endpoint accessibility
- Error handling for non-existent endpoints

## GraphQL Playground

For interactive GraphQL testing, you can use:

1. **Apollo Studio Sandbox**: https://studio.apollographql.com/sandbox/explorer
   - Connect to: `http://localhost:4001/graphql`

2. **GraphQL Playground**: Install and run locally
   ```bash
   npm install -g graphql-playground
   graphql-playground
   ```

3. **Browser-based**: Open `http://localhost:4001/graphql` in your browser (if introspection is enabled)

## Performance Testing

### Load Testing gRPC

```bash
# Install ghz (gRPC benchmarking tool)
brew install ghz  # macOS

# Run load test
ghz --insecure \
  --proto products.proto \
  --call products.ProductsCommandService/CreateProduct \
  -d '{"name": "Load Test Product", "description": "Performance testing"}' \
  -n 1000 \
  -c 10 \
  localhost:50051
```

### Load Testing GraphQL

```bash
# Install autocannon
npm install -g autocannon

# Run load test
autocannon -c 10 -d 30 \
  -m POST \
  -H "Content-Type: application/json" \
  -b '{"query": "query { product(id: \"a1b2c3d4-e5f6-7890-abcd-ef1234567890\") { id name } }"}' \
  http://localhost:4001/graphql
```

## Debugging Tips

### Enable Debug Logging

```bash
# Command service
docker compose exec products-command sh -c "export LOG_LEVEL=debug && npm start"

# Query service
docker compose exec products-query sh -c "export LOG_LEVEL=debug && npm start"
```

### Check Database State

```bash
# Write database
docker compose exec postgres psql -U postgres -d products_write_db \
  -c "SELECT COUNT(*) as total_products FROM products_catalog;"

# Read database
docker compose exec postgres psql -U postgres -d products_read_db \
  -c "SELECT COUNT(*) as total_products FROM products_projection;"
```

### Verify Event Flow

```bash
# Check if events are being published
docker compose exec kafka kafka-console-consumer \
  --bootstrap-server localhost:9092 \
  --topic products_events \
  --from-beginning \
  --max-messages 10

# Check consumer group status
docker compose exec kafka kafka-consumer-groups \
  --bootstrap-server localhost:9092 \
  --describe \
  --group products-query-group
```

## Common Issues and Solutions

### Issue: Product not appearing in query service

**Solution:**
1. Check if event was published to Kafka
2. Verify event projector is running: `curl http://localhost:4001/health`
3. Check query service logs: `docker compose logs products-query`
4. Verify consumer group is active

### Issue: gRPC connection refused

**Solution:**
1. Check if service is running: `docker compose ps products-command`
2. Verify port is accessible: `nc -zv localhost 50051`
3. Check service logs: `docker compose logs products-command`

### Issue: GraphQL returns null

**Solution:**
1. Verify product exists in read database
2. Check if event projection completed
3. Verify product ID is correct (valid UUID format)
4. Check query service logs for errors

## Next Steps

- Review [TESTING_GUIDE.md](TESTING_GUIDE.md) for automated testing
- Check [HEALTH_ENDPOINTS.md](products-query/HEALTH_ENDPOINTS.md) for monitoring details
- See [README.md](README.md) for complete system documentation
