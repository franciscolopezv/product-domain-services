# Quick Start Testing Guide

Get up and running with testing in 5 minutes!

## Prerequisites

```bash
# Install grpcurl (for gRPC testing)
brew install grpcurl  # macOS
# or download from: https://github.com/fullstorydev/grpcurl/releases

# Install jq (for JSON formatting)
brew install jq  # macOS
```

## Start the System

```bash
# 1. Start all services
docker compose up -d

# 2. Wait for services to be ready (30 seconds)
sleep 30

# 3. Check if services are healthy
curl http://localhost:8080/health  # Command service
curl http://localhost:4001/health  # Query service
```

## Test in 3 Steps

### Step 1: Create a Product (gRPC)

```bash
grpcurl -plaintext \
  -proto products.proto \
  -d '{"name": "Test Product", "description": "My first product"}' \
  localhost:50051 \
  products.ProductsCommandService/CreateProduct
```

**Copy the `id` from the response!**

### Step 2: Wait for Event Projection

```bash
sleep 3
```

### Step 3: Query the Product (GraphQL)

```bash
# Replace YOUR_PRODUCT_ID with the ID from Step 1
curl -X POST http://localhost:4001/graphql \
  -H "Content-Type: application/json" \
  -d '{
    "query": "query { product(id: \"YOUR_PRODUCT_ID\") { id name description } }"
  }' | jq .
```

## Use the Test Scripts

### Interactive gRPC Testing

```bash
./test-grpc.sh
```

Choose from the menu:
- Option 2: Test valid product creation
- Option 3: Test validation errors
- Option 8: Run all tests

### Health Endpoints Testing

```bash
./test-health-endpoints.sh
```

## Common Test Commands

### Create Product
```bash
grpcurl -plaintext -proto products.proto \
  -d '{"name": "Product Name", "description": "Description"}' \
  localhost:50051 products.ProductsCommandService/CreateProduct
```

### Query Product
```bash
curl -X POST http://localhost:4001/graphql \
  -H "Content-Type: application/json" \
  -d '{"query": "query { product(id: \"PRODUCT_ID\") { id name description } }"}' | jq .
```

### Check Health
```bash
curl http://localhost:8080/health | jq .  # Command service
curl http://localhost:4001/health | jq .  # Query service
```

### View Logs
```bash
docker compose logs -f products-command  # Command service logs
docker compose logs -f products-query    # Query service logs
```

### Check Database
```bash
# Write database
docker compose exec postgres psql -U postgres -d products_write_db \
  -c "SELECT * FROM products_catalog ORDER BY created_at DESC LIMIT 5;"

# Read database
docker compose exec postgres psql -U postgres -d products_read_db \
  -c "SELECT * FROM products_projection ORDER BY created_at DESC LIMIT 5;"
```

### Monitor Kafka Events
```bash
docker compose exec kafka kafka-console-consumer \
  --bootstrap-server localhost:9092 \
  --topic products_events \
  --from-beginning \
  --max-messages 10
```

## Troubleshooting

### Services not responding?
```bash
# Check if containers are running
docker compose ps

# Restart services
docker compose restart

# Check logs for errors
docker compose logs
```

### Can't connect to gRPC?
```bash
# Verify port is open
nc -zv localhost 50051

# Check service logs
docker compose logs products-command
```

### GraphQL returns null?
```bash
# Wait longer for event projection
sleep 5

# Check if event projector is running
curl http://localhost:4001/health | jq .services.eventProjector

# Verify product exists in read database
docker compose exec postgres psql -U postgres -d products_read_db \
  -c "SELECT COUNT(*) FROM products_projection;"
```

## Next Steps

- **Detailed Examples**: See [TESTING_EXAMPLES.md](TESTING_EXAMPLES.md)
- **Full Documentation**: See [README.md](README.md)
- **Automated Tests**: See [TESTING_GUIDE.md](TESTING_GUIDE.md)
- **Health Monitoring**: See [products-query/HEALTH_ENDPOINTS.md](products-query/HEALTH_ENDPOINTS.md)

## Quick Reference Card

| What | Command |
|------|---------|
| Start system | `docker compose up -d` |
| Stop system | `docker compose down` |
| Create product | `./test-grpc.sh` → Option 2 |
| Query product | See GraphQL example above |
| Check health | `curl http://localhost:4001/health` |
| View logs | `docker compose logs -f` |
| Run all tests | `./test-grpc.sh` → Option 8 |
| Clean up | `docker compose down -v` |

---

**Happy Testing! 🚀**
