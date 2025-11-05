# Products Command Service - Docker Testing Guide

This guide will walk you through testing the Products Command Service running in Docker using gRPC curl.

## Prerequisites

1. **Docker and Docker Compose** installed
2. **grpcurl** installed for testing gRPC endpoints
3. **curl** for HTTP health checks

### Install grpcurl

```bash
# macOS (using Homebrew)
brew install grpcurl

# Or download from GitHub releases
# https://github.com/fullstorydev/grpcurl/releases
```

## Step 1: Environment Setup

1. **Copy environment file:**
```bash
cp .env.example .env
```

2. **Verify .env file** (should already be configured for Docker):
```bash
cat .env
```

## Step 2: Start the Services

1. **Build and start all services:**
```bash
docker-compose up --build -d
```

2. **Check service status:**
```bash
docker-compose ps
```

3. **View logs to ensure services are starting correctly:**
```bash
# View all logs
docker-compose logs -f

# View specific service logs
docker-compose logs -f products-command
docker-compose logs -f postgres
docker-compose logs -f kafka
```

## Step 3: Verify Service Health

1. **Check database is ready:**
```bash
docker-compose exec postgres pg_isready -U postgres
```

2. **Check command service health:**
```bash
curl http://localhost:8080/health
```

Expected response:
```json
{
  "status": "healthy",
  "timestamp": "2024-11-04T18:45:00.000Z",
  "services": {
    "database": "healthy",
    "kafka": "healthy"
  }
}
```

3. **Verify gRPC service is listening:**
```bash
# Check if port 50051 is open
nc -zv localhost 50051
```

## Step 4: Test Product Creation with gRPC

### Method 1: Using grpcurl with reflection (if enabled)

1. **List available services:**
```bash
grpcurl -plaintext localhost:50051 list
```

2. **Describe the CreateProduct method:**
```bash
grpcurl -plaintext localhost:50051 describe products.ProductsCommandService.CreateProduct
```

### Method 2: Using grpcurl with proto file

1. **Test CreateProduct with valid data:**
```bash
grpcurl -plaintext \
  -proto products.proto \
  -d '{
    "name": "Test Product",
    "description": "This is a test product created via gRPC"
  }' \
  localhost:50051 \
  products.ProductsCommandService/CreateProduct
```

Expected response:
```json
{
  "productId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "SUCCESS"
}
```

2. **Test CreateProduct without description:**
```bash
grpcurl -plaintext \
  -proto products.proto \
  -d '{
    "name": "Product Without Description"
  }' \
  localhost:50051 \
  products.ProductsCommandService/CreateProduct
```

3. **Test validation errors:**
```bash
# Empty name (should fail)
grpcurl -plaintext \
  -proto products.proto \
  -d '{
    "name": "",
    "description": "This should fail"
  }' \
  localhost:50051 \
  products.ProductsCommandService/CreateProduct

# Name too long (should fail)
grpcurl -plaintext \
  -proto products.proto \
  -d '{
    "name": "'$(printf 'a%.0s' {1..300})'",
    "description": "This should fail"
  }' \
  localhost:50051 \
  products.ProductsCommandService/CreateProduct
```

## Step 5: Verify Data Persistence

1. **Connect to database and check data:**
```bash
docker-compose exec postgres psql -U postgres -d products_write_db
```

2. **Query products table:**
```sql
SELECT * FROM products_catalog ORDER BY created_at DESC LIMIT 5;
```

3. **Exit database:**
```sql
\q
```

## Step 6: Verify Kafka Events

1. **Check Kafka topics:**
```bash
docker-compose exec kafka kafka-topics --bootstrap-server localhost:9092 --list
```

2. **Consume events from products_events topic:**
```bash
docker-compose exec kafka kafka-console-consumer \
  --bootstrap-server localhost:9092 \
  --topic products_events \
  --from-beginning \
  --property print.headers=true \
  --property print.timestamp=true
```

You should see ProductCreated events like:
```json
{
  "eventId": "123e4567-e89b-12d3-a456-426614174000",
  "eventType": "ProductCreated",
  "aggregateId": "550e8400-e29b-41d4-a716-446655440000",
  "aggregateType": "Product",
  "eventVersion": 1,
  "timestamp": "2024-11-04T18:45:00.000Z",
  "data": {
    "productId": "550e8400-e29b-41d4-a716-446655440000",
    "name": "Test Product",
    "description": "This is a test product created via gRPC"
  },
  "metadata": {
    "correlationId": "abc123-def456-ghi789"
  }
}
```

## Step 7: Performance Testing

1. **Create multiple products quickly:**
```bash
for i in {1..10}; do
  grpcurl -plaintext \
    -proto products.proto \
    -d "{
      \"name\": \"Product $i\",
      \"description\": \"Test product number $i\"
    }" \
    localhost:50051 \
    products.ProductsCommandService/CreateProduct
done
```

2. **Monitor service logs during load:**
```bash
docker-compose logs -f products-command
```

## Troubleshooting

### Service Won't Start
```bash
# Check container status
docker-compose ps

# Check logs for errors
docker-compose logs products-command

# Restart specific service
docker-compose restart products-command
```

### Database Connection Issues
```bash
# Check database logs
docker-compose logs postgres

# Test database connection
docker-compose exec postgres pg_isready -U postgres

# Connect to database manually
docker-compose exec postgres psql -U postgres -d products_write_db
```

### Kafka Issues
```bash
# Check Kafka logs
docker-compose logs kafka

# List topics
docker-compose exec kafka kafka-topics --bootstrap-server localhost:9092 --list

# Check consumer groups
docker-compose exec kafka kafka-consumer-groups --bootstrap-server localhost:9092 --list
```

### gRPC Connection Issues
```bash
# Test port connectivity
nc -zv localhost 50051

# Check if service is binding correctly
docker-compose exec products-command netstat -tlnp | grep 50051
```

## Cleanup

1. **Stop all services:**
```bash
docker-compose down
```

2. **Remove volumes (clears all data):**
```bash
docker-compose down -v
```

3. **Remove images:**
```bash
docker-compose down --rmi all
```

## Advanced Testing

### Load Testing with grpcurl
```bash
# Install hey for HTTP load testing (if needed for health endpoint)
brew install hey

# For gRPC load testing, you can use ghz
go install github.com/bojand/ghz/cmd/ghz@latest

# Run load test
ghz --insecure \
  --proto products.proto \
  --call products.ProductsCommandService/CreateProduct \
  -d '{"name":"Load Test Product","description":"Generated by load test"}' \
  -c 10 \
  -n 100 \
  localhost:50051
```

### Monitoring
```bash
# Monitor resource usage
docker stats

# Monitor specific container
docker stats products-command-service
```

This guide provides comprehensive testing coverage for your Products Command Service running in Docker!