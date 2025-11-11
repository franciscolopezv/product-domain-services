# Testing Summary

Complete overview of testing capabilities for the Products Microservice system.

## Testing Documentation

| Document | Purpose | Audience |
|----------|---------|----------|
| [QUICK_START_TESTING.md](QUICK_START_TESTING.md) | Get started testing in 5 minutes | New users |
| [TESTING_EXAMPLES.md](TESTING_EXAMPLES.md) | Detailed testing scenarios and examples | All users |
| [TESTING_GUIDE.md](TESTING_GUIDE.md) | Automated testing and CI/CD | Developers |
| [products-query/HEALTH_ENDPOINTS.md](products-query/HEALTH_ENDPOINTS.md) | Health monitoring documentation | DevOps/SRE |
| [README.md](README.md) | Complete system documentation | All users |

## Testing Tools

### Provided Scripts

| Script | Purpose | Usage |
|--------|---------|-------|
| `test-grpc.sh` | Interactive gRPC testing | `./test-grpc.sh` |
| `test-health-endpoints.sh` | Health endpoint testing | `./test-health-endpoints.sh` |
| `migrate.sh` | Database migrations | `./migrate.sh` |
| `docker-cleanup.sh` | Clean up Docker resources | `./docker-cleanup.sh` |

### External Tools

| Tool | Purpose | Installation |
|------|---------|--------------|
| grpcurl | gRPC command-line client | `brew install grpcurl` |
| jq | JSON processor | `brew install jq` |
| curl | HTTP client | Pre-installed on most systems |
| Docker | Container runtime | https://docker.com |

## Test Coverage

### Command Service (gRPC)

✅ **Unit Tests**
- Command handler validation
- Event structure validation
- Business logic validation

✅ **Integration Tests**
- gRPC server endpoints
- Database operations
- Kafka event publishing

✅ **Manual Testing**
- Interactive test script
- grpcurl commands
- Health endpoint checks

### Query Service (GraphQL)

✅ **Unit Tests**
- GraphQL resolvers
- Query handler logic
- Event projector logic
- Kafka consumer logic

✅ **Integration Tests**
- GraphQL queries
- Kafka event projection
- End-to-end flow
- Health endpoints
- Federation endpoints

✅ **Manual Testing**
- GraphQL queries via curl
- Health endpoint checks
- Federation SDL verification

## Testing Workflows

### 1. Quick Smoke Test (2 minutes)

```bash
# Start services
docker compose up -d && sleep 30

# Check health
curl http://localhost:8080/health | jq .status
curl http://localhost:4001/health | jq .status

# Create and query a product
./test-grpc.sh test
```

### 2. Comprehensive Manual Test (10 minutes)

```bash
# Run interactive test menu
./test-grpc.sh

# Select options:
# 1. Check prerequisites
# 2. Test valid products
# 3. Test validation
# 4. Create batch
# 5. Check database
# 6. Check Kafka
```

### 3. Automated Test Suite (5 minutes)

```bash
# Command service tests
cd products-command && npm test

# Query service tests
cd products-query && npm test
```

### 4. End-to-End Test (3 minutes)

```bash
# Create product via gRPC
PRODUCT_ID=$(grpcurl -plaintext -proto products.proto \
  -d '{"name": "E2E Test", "description": "Testing"}' \
  localhost:50051 products.ProductsCommandService/CreateProduct | jq -r '.id')

# Wait for projection
sleep 3

# Query via GraphQL
curl -X POST http://localhost:4001/graphql \
  -H "Content-Type: application/json" \
  -d "{\"query\": \"query { product(id: \\\"$PRODUCT_ID\\\") { id name } }\"}" | jq .
```

### 5. Performance Test (5 minutes)

```bash
# Install tools
brew install ghz autocannon

# Load test gRPC
ghz --insecure --proto products.proto \
  --call products.ProductsCommandService/CreateProduct \
  -d '{"name": "Load Test", "description": "Performance"}' \
  -n 1000 -c 10 localhost:50051

# Load test GraphQL
autocannon -c 10 -d 30 -m POST \
  -H "Content-Type: application/json" \
  -b '{"query": "query { product(id: \"test-id\") { id name } }"}' \
  http://localhost:4001/graphql
```

## Test Scenarios by Use Case

### Developer Onboarding

1. Read [QUICK_START_TESTING.md](QUICK_START_TESTING.md)
2. Run `./test-grpc.sh` → Option 8 (Run all tests)
3. Review [TESTING_EXAMPLES.md](TESTING_EXAMPLES.md)
4. Run automated tests: `npm test`

### Feature Development

1. Write unit tests first
2. Implement feature
3. Run unit tests: `npm test -- path/to/test.ts`
4. Run integration tests: `npm test`
5. Manual testing with scripts

### Bug Investigation

1. Check service health: `curl http://localhost:4001/health`
2. Review logs: `docker compose logs -f`
3. Check database state
4. Monitor Kafka events
5. Run relevant test suite

### Production Deployment

1. Run full test suite: `npm test`
2. Run integration tests
3. Verify health endpoints
4. Test federation endpoints
5. Performance testing
6. Monitor Kafka consumer groups

## Test Data Management

### Create Test Data

```bash
# Use the batch creation script
./test-grpc.sh batch

# Or create specific test products
grpcurl -plaintext -proto products.proto \
  -d '{"name": "Test Product 1", "description": "Test data"}' \
  localhost:50051 products.ProductsCommandService/CreateProduct
```

### Clean Test Data

```bash
# Clean write database
docker compose exec postgres psql -U postgres -d products_write_db \
  -c "TRUNCATE TABLE products_catalog CASCADE;"

# Clean read database
docker compose exec postgres psql -U postgres -d products_read_db \
  -c "TRUNCATE TABLE products_projection CASCADE;"

# Or reset everything
docker compose down -v
docker compose up -d
./migrate.sh
```

### Verify Test Data

```bash
# Check write database
docker compose exec postgres psql -U postgres -d products_write_db \
  -c "SELECT COUNT(*) FROM products_catalog;"

# Check read database
docker compose exec postgres psql -U postgres -d products_read_db \
  -c "SELECT COUNT(*) FROM products_projection;"

# Check Kafka events
docker compose exec kafka kafka-console-consumer \
  --bootstrap-server localhost:9092 \
  --topic products_events \
  --from-beginning \
  --max-messages 10
```

## Continuous Integration

### GitHub Actions Example

```yaml
name: Test Products Microservice

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      
      - name: Start services
        run: docker compose up -d
      
      - name: Wait for services
        run: sleep 30
      
      - name: Run command service tests
        run: cd products-command && npm test
      
      - name: Run query service tests
        run: cd products-query && npm test
      
      - name: Run integration tests
        run: ./test-grpc.sh all
      
      - name: Check health endpoints
        run: ./test-health-endpoints.sh
```

## Monitoring and Observability

### Health Checks

```bash
# Command service
curl http://localhost:8080/health

# Query service
curl http://localhost:4001/health

# Check specific components
curl http://localhost:4001/health | jq .services.eventProjector
```

### Metrics

```bash
# Database connections
docker compose exec postgres psql -U postgres \
  -c "SELECT count(*) FROM pg_stat_activity;"

# Kafka consumer lag
docker compose exec kafka kafka-consumer-groups \
  --bootstrap-server localhost:9092 \
  --describe --group products-query-group
```

### Logs

```bash
# Real-time logs
docker compose logs -f products-command
docker compose logs -f products-query

# Search logs
docker compose logs products-command | grep ERROR
docker compose logs products-query | grep "Event projected"
```

## Best Practices

### Testing Strategy

1. **Write tests first** (TDD approach)
2. **Test at multiple levels** (unit, integration, e2e)
3. **Use test scripts** for manual testing
4. **Automate everything** that can be automated
5. **Monitor in production** with health endpoints

### Test Organization

1. **Unit tests**: Test individual components in isolation
2. **Integration tests**: Test component interactions
3. **E2E tests**: Test complete user workflows
4. **Performance tests**: Test under load
5. **Manual tests**: Exploratory and edge cases

### Test Maintenance

1. **Keep tests fast** (use mocks where appropriate)
2. **Keep tests independent** (no shared state)
3. **Keep tests readable** (clear naming and structure)
4. **Keep tests updated** (refactor with code changes)
5. **Keep tests documented** (explain complex scenarios)

## Troubleshooting Tests

### Tests Failing Locally

1. Clean Docker volumes: `docker compose down -v`
2. Rebuild images: `docker compose build --no-cache`
3. Check port conflicts: `lsof -i :50051 -i :4001`
4. Verify environment variables
5. Check logs for errors

### Tests Passing Locally but Failing in CI

1. Check timing issues (add waits)
2. Verify environment differences
3. Check resource constraints
4. Review CI logs carefully
5. Test in CI-like environment locally

### Flaky Tests

1. Add proper waits for async operations
2. Use retries for network operations
3. Clean up test data properly
4. Check for race conditions
5. Isolate test dependencies

## Getting Help

- **Documentation**: Start with [README.md](README.md)
- **Quick Start**: See [QUICK_START_TESTING.md](QUICK_START_TESTING.md)
- **Examples**: Check [TESTING_EXAMPLES.md](TESTING_EXAMPLES.md)
- **Issues**: Review logs and health endpoints
- **Community**: Check project issues and discussions

---

**Last Updated**: November 2025
