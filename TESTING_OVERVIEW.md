# Testing Overview

Visual guide to the testing ecosystem for the Products Microservice.

## Documentation Map

```
📚 Testing Documentation
│
├── 🚀 QUICK_START_TESTING.md
│   └── Get started in 5 minutes
│       ├── Prerequisites
│       ├── 3-step test flow
│       └── Common commands
│
├── 📖 TESTING_EXAMPLES.md
│   └── Detailed test scenarios
│       ├── Create and query products
│       ├── Validation testing
│       ├── Health monitoring
│       ├── Federation testing
│       ├── Batch operations
│       └── Event verification
│
├── 🔧 TESTING_GUIDE.md
│   └── Automated testing
│       ├── Unit tests
│       ├── Integration tests
│       └── CI/CD setup
│
├── 📊 TESTING_SUMMARY.md
│   └── Complete overview
│       ├── Test coverage
│       ├── Workflows
│       ├── Best practices
│       └── Troubleshooting
│
├── 💚 products-query/HEALTH_ENDPOINTS.md
│   └── Health monitoring
│       ├── /health endpoint
│       ├── /_service endpoint
│       └── Monitoring integration
│
└── 📘 README.md
    └── Main documentation
        ├── Architecture
        ├── Quick start
        ├── Testing sections
        └── Quick reference
```

## Testing Tools Map

```
🛠️ Testing Tools
│
├── 📜 Scripts
│   ├── test-grpc.sh              → Interactive gRPC testing
│   ├── test-health-endpoints.sh  → Health endpoint testing
│   ├── migrate.sh                → Database migrations
│   └── docker-cleanup.sh         → Clean up resources
│
├── 🔌 External Tools
│   ├── grpcurl                   → gRPC CLI client
│   ├── curl                      → HTTP client
│   ├── jq                        → JSON processor
│   ├── ghz                       → gRPC load testing
│   └── autocannon                → HTTP load testing
│
└── 🧪 Test Suites
    ├── products-command/tests/   → Command service tests
    │   ├── unit/                 → Unit tests
    │   └── integration/          → Integration tests
    │
    └── products-query/tests/     → Query service tests
        ├── unit/                 → Unit tests
        └── integration/          → Integration tests
```

## Test Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        Testing Workflow                          │
└─────────────────────────────────────────────────────────────────┘

1. SETUP
   ├── docker compose up -d
   ├── Wait for services (30s)
   └── Check health endpoints
       ├── curl http://localhost:8080/health
       └── curl http://localhost:4001/health

2. MANUAL TESTING
   ├── gRPC Testing (Command Service)
   │   ├── ./test-grpc.sh
   │   └── grpcurl commands
   │
   └── GraphQL Testing (Query Service)
       ├── curl commands
       └── GraphQL Playground

3. AUTOMATED TESTING
   ├── Unit Tests
   │   ├── cd products-command && npm test
   │   └── cd products-query && npm test
   │
   └── Integration Tests
       ├── npm test -- integration/
       └── End-to-end tests

4. VERIFICATION
   ├── Check databases
   │   ├── Write DB: products_write_db
   │   └── Read DB: products_read_db
   │
   ├── Monitor Kafka events
   │   └── kafka-console-consumer
   │
   └── Review logs
       ├── docker compose logs products-command
       └── docker compose logs products-query

5. CLEANUP
   └── docker compose down -v
```

## Service Testing Matrix

| Service | Test Type | Tool | Command |
|---------|-----------|------|---------|
| **Command Service** | Manual | grpcurl | `./test-grpc.sh` |
| | Unit | Jest | `cd products-command && npm test` |
| | Integration | Jest | `npm test -- integration/` |
| | Health | curl | `curl http://localhost:8080/health` |
| | Load | ghz | `ghz --proto products.proto ...` |
| **Query Service** | Manual | curl | `curl -X POST http://localhost:4001/graphql` |
| | Unit | Jest | `cd products-query && npm test` |
| | Integration | Jest | `npm test -- integration/` |
| | Health | curl | `curl http://localhost:4001/health` |
| | Federation | curl | `curl http://localhost:4001/_service` |
| | Load | autocannon | `autocannon http://localhost:4001/graphql` |

## Test Coverage Map

```
📊 Test Coverage
│
├── Command Service (products-command)
│   ├── ✅ Unit Tests (90%+)
│   │   ├── Command handlers
│   │   ├── Validation logic
│   │   └── Event structure
│   │
│   ├── ✅ Integration Tests (85%+)
│   │   ├── gRPC endpoints
│   │   ├── Database operations
│   │   └── Kafka publishing
│   │
│   └── ✅ Manual Tests
│       ├── Interactive script
│       ├── Health checks
│       └── Error scenarios
│
└── Query Service (products-query)
    ├── ✅ Unit Tests (90%+)
    │   ├── GraphQL resolvers
    │   ├── Query handlers
    │   ├── Event projector
    │   └── Kafka consumer
    │
    ├── ✅ Integration Tests (85%+)
    │   ├── GraphQL queries
    │   ├── Event projection
    │   ├── Health endpoints
    │   ├── Federation endpoints
    │   └── End-to-end flow
    │
    └── ✅ Manual Tests
        ├── GraphQL queries
        ├── Health checks
        └── Federation SDL
```

## Quick Decision Tree

```
❓ What do you want to do?
│
├── 🆕 First time testing?
│   └── → Read QUICK_START_TESTING.md
│
├── 📚 Need detailed examples?
│   └── → Read TESTING_EXAMPLES.md
│
├── 🤖 Setting up CI/CD?
│   └── → Read TESTING_GUIDE.md
│
├── 🔍 Need complete overview?
│   └── → Read TESTING_SUMMARY.md
│
├── 💚 Setting up monitoring?
│   └── → Read products-query/HEALTH_ENDPOINTS.md
│
├── 🐛 Debugging an issue?
│   └── → Check logs and health endpoints
│       ├── docker compose logs
│       └── curl http://localhost:4001/health
│
└── 🚀 Ready to test?
    ├── Manual: ./test-grpc.sh
    └── Automated: npm test
```

## Testing Checklist

### Before Committing Code

- [ ] All unit tests pass
- [ ] All integration tests pass
- [ ] Manual testing completed
- [ ] Health endpoints working
- [ ] No linting errors
- [ ] Code coverage maintained

### Before Deploying

- [ ] Full test suite passes
- [ ] Integration tests pass
- [ ] Health endpoints verified
- [ ] Federation endpoints tested
- [ ] Performance testing done
- [ ] Logs reviewed
- [ ] Database migrations tested

### After Deploying

- [ ] Health checks passing
- [ ] Services responding
- [ ] Event projection working
- [ ] Kafka consumers active
- [ ] No error logs
- [ ] Metrics looking good

## Common Testing Patterns

### Pattern 1: Create and Verify

```bash
# 1. Create via command service
PRODUCT_ID=$(grpcurl ... | jq -r '.id')

# 2. Wait for projection
sleep 3

# 3. Verify via query service
curl -X POST http://localhost:4001/graphql ...
```

### Pattern 2: Test Validation

```bash
# 1. Send invalid data
grpcurl ... -d '{"name": ""}' ...

# 2. Expect error response
# 3. Verify error message
```

### Pattern 3: Monitor Events

```bash
# 1. Start Kafka consumer
docker compose exec kafka kafka-console-consumer ... &

# 2. Perform action
grpcurl ... -d '{"name": "Test"}' ...

# 3. Verify event published
```

### Pattern 4: Health Check Loop

```bash
# Continuous health monitoring
while true; do
  curl http://localhost:4001/health | jq .status
  sleep 5
done
```

## Testing Best Practices Summary

### ✅ DO

- Use provided test scripts
- Test at multiple levels (unit, integration, e2e)
- Check health endpoints regularly
- Monitor Kafka events
- Clean up test data
- Document test scenarios
- Automate repetitive tests

### ❌ DON'T

- Skip unit tests
- Test only happy paths
- Ignore health check failures
- Leave test data in production
- Test in production first
- Commit failing tests
- Skip integration tests

## Getting Started Paths

### Path 1: Quick Learner (15 minutes)

1. Read [QUICK_START_TESTING.md](QUICK_START_TESTING.md) (5 min)
2. Run `./test-grpc.sh` (5 min)
3. Try manual GraphQL queries (5 min)

### Path 2: Thorough Developer (1 hour)

1. Read [README.md](README.md) (15 min)
2. Read [TESTING_EXAMPLES.md](TESTING_EXAMPLES.md) (20 min)
3. Run all test scripts (15 min)
4. Run automated tests (10 min)

### Path 3: DevOps Engineer (30 minutes)

1. Read [TESTING_SUMMARY.md](TESTING_SUMMARY.md) (10 min)
2. Read [products-query/HEALTH_ENDPOINTS.md](products-query/HEALTH_ENDPOINTS.md) (10 min)
3. Test health endpoints (5 min)
4. Review monitoring setup (5 min)

## Support and Resources

### Documentation

- 📘 [README.md](README.md) - Main documentation
- 🚀 [QUICK_START_TESTING.md](QUICK_START_TESTING.md) - Quick start guide
- 📖 [TESTING_EXAMPLES.md](TESTING_EXAMPLES.md) - Detailed examples
- 📊 [TESTING_SUMMARY.md](TESTING_SUMMARY.md) - Complete overview
- 🔧 [TESTING_GUIDE.md](TESTING_GUIDE.md) - Automated testing
- 💚 [products-query/HEALTH_ENDPOINTS.md](products-query/HEALTH_ENDPOINTS.md) - Health monitoring

### Scripts

- `./test-grpc.sh` - Interactive gRPC testing
- `./test-health-endpoints.sh` - Health endpoint testing
- `./migrate.sh` - Database migrations
- `./docker-cleanup.sh` - Clean up resources

### External Resources

- [grpcurl Documentation](https://github.com/fullstorydev/grpcurl)
- [Apollo GraphQL Documentation](https://www.apollographql.com/docs/)
- [Kafka Documentation](https://kafka.apache.org/documentation/)
- [Docker Compose Documentation](https://docs.docker.com/compose/)

---

**Happy Testing! 🎉**
