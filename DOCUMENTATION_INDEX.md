# Documentation Index

Complete index of all documentation for the Products Microservice system.

## 📚 Main Documentation

| Document | Description | Audience |
|----------|-------------|----------|
| [README.md](README.md) | Main system documentation with architecture, setup, and testing | Everyone |
| [TESTING_OVERVIEW.md](TESTING_OVERVIEW.md) | Visual guide to the testing ecosystem | Everyone |

## 🚀 Getting Started

| Document | Description | Time Required |
|----------|-------------|---------------|
| [QUICK_START_TESTING.md](QUICK_START_TESTING.md) | Get started testing in 5 minutes | 5 minutes |
| [TESTING_EXAMPLES.md](TESTING_EXAMPLES.md) | Detailed testing scenarios and examples | 20 minutes |

## 🧪 Testing Documentation

| Document | Description | Audience |
|----------|-------------|----------|
| [TESTING_SUMMARY.md](TESTING_SUMMARY.md) | Complete testing overview with workflows and best practices | Developers, QA |
| [TESTING_GUIDE.md](TESTING_GUIDE.md) | Automated testing setup and CI/CD integration | Developers, DevOps |
| [products-query/HEALTH_ENDPOINTS.md](products-query/HEALTH_ENDPOINTS.md) | Health monitoring and federation endpoints | DevOps, SRE |

## 🔧 Service Documentation

| Document | Description | Audience |
|----------|-------------|----------|
| [products-command/README.md](products-command/README.md) | Command service documentation | Developers |
| [products-query/README.md](products-query/README.md) | Query service documentation | Developers |

## 🗄️ Database Documentation

| Document | Description | Audience |
|----------|-------------|----------|
| [MIGRATION_GUIDE.md](MIGRATION_GUIDE.md) | Database migration instructions | Developers, DevOps |
| [migrations/](migrations/) | Database migration scripts | Developers, DBA |

## 📜 Scripts and Tools

| Script | Description | Usage |
|--------|-------------|-------|
| [test-grpc.sh](test-grpc.sh) | Interactive gRPC testing script | `./test-grpc.sh` |
| [test-health-endpoints.sh](test-health-endpoints.sh) | Health endpoint testing script | `./test-health-endpoints.sh` |
| [migrate.sh](migrate.sh) | Database migration runner | `./migrate.sh` |
| [docker-cleanup.sh](docker-cleanup.sh) | Docker cleanup utility | `./docker-cleanup.sh` |

## 🔌 Technical Specifications

| File | Description | Audience |
|------|-------------|----------|
| [products.proto](products.proto) | gRPC service definitions | Developers |
| [docker-compose.yml](docker-compose.yml) | Main Docker Compose configuration | DevOps |
| [docker-compose.dev.yml](docker-compose.dev.yml) | Development environment configuration | Developers |
| [docker-compose.light.yml](docker-compose.light.yml) | Lightweight configuration | Developers |

## 📖 Documentation by Role

### For New Developers

1. Start with [README.md](README.md) - Understand the architecture
2. Follow [QUICK_START_TESTING.md](QUICK_START_TESTING.md) - Get hands-on quickly
3. Review [TESTING_EXAMPLES.md](TESTING_EXAMPLES.md) - Learn testing patterns
4. Read service READMEs for detailed implementation

### For QA Engineers

1. Read [TESTING_OVERVIEW.md](TESTING_OVERVIEW.md) - Understand testing ecosystem
2. Follow [TESTING_EXAMPLES.md](TESTING_EXAMPLES.md) - Learn test scenarios
3. Use [test-grpc.sh](test-grpc.sh) and [test-health-endpoints.sh](test-health-endpoints.sh) - Manual testing
4. Review [TESTING_SUMMARY.md](TESTING_SUMMARY.md) - Complete testing guide

### For DevOps Engineers

1. Read [README.md](README.md) - Understand system architecture
2. Review [MIGRATION_GUIDE.md](MIGRATION_GUIDE.md) - Database setup
3. Study [products-query/HEALTH_ENDPOINTS.md](products-query/HEALTH_ENDPOINTS.md) - Monitoring setup
4. Check [TESTING_GUIDE.md](TESTING_GUIDE.md) - CI/CD integration

### For Architects

1. Read [README.md](README.md) - System architecture and CQRS pattern
2. Review [products.proto](products.proto) - Service contracts
3. Study service READMEs - Implementation details
4. Check [TESTING_SUMMARY.md](TESTING_SUMMARY.md) - Testing strategy

## 📖 Documentation by Task

### Setting Up the System

1. [README.md](README.md) - Prerequisites and quick start
2. [MIGRATION_GUIDE.md](MIGRATION_GUIDE.md) - Database setup
3. [docker-compose.yml](docker-compose.yml) - Service configuration

### Testing the System

1. [QUICK_START_TESTING.md](QUICK_START_TESTING.md) - Quick start
2. [TESTING_EXAMPLES.md](TESTING_EXAMPLES.md) - Detailed examples
3. [test-grpc.sh](test-grpc.sh) - gRPC testing
4. [test-health-endpoints.sh](test-health-endpoints.sh) - Health testing

### Developing Features

1. Service READMEs - Service-specific documentation
2. [TESTING_GUIDE.md](TESTING_GUIDE.md) - Test-driven development
3. [products.proto](products.proto) - API contracts

### Deploying to Production

1. [MIGRATION_GUIDE.md](MIGRATION_GUIDE.md) - Database migrations
2. [products-query/HEALTH_ENDPOINTS.md](products-query/HEALTH_ENDPOINTS.md) - Health monitoring
3. [TESTING_SUMMARY.md](TESTING_SUMMARY.md) - Pre-deployment testing

### Troubleshooting Issues

1. [README.md](README.md) - Troubleshooting section
2. [TESTING_SUMMARY.md](TESTING_SUMMARY.md) - Debugging tips
3. Service logs and health endpoints

## 🔍 Quick Reference

### Most Important Documents

1. **[README.md](README.md)** - Start here for everything
2. **[QUICK_START_TESTING.md](QUICK_START_TESTING.md)** - Get testing quickly
3. **[TESTING_OVERVIEW.md](TESTING_OVERVIEW.md)** - Understand the testing ecosystem

### Most Used Scripts

1. **[test-grpc.sh](test-grpc.sh)** - Interactive gRPC testing
2. **[test-health-endpoints.sh](test-health-endpoints.sh)** - Health checks
3. **[migrate.sh](migrate.sh)** - Database migrations

### Most Referenced Specifications

1. **[products.proto](products.proto)** - gRPC API definitions
2. **[docker-compose.yml](docker-compose.yml)** - Service configuration
3. **[products-query/HEALTH_ENDPOINTS.md](products-query/HEALTH_ENDPOINTS.md)** - Monitoring specs

## 📊 Documentation Statistics

- **Total Documents**: 15+
- **Testing Documents**: 5
- **Service Documents**: 2
- **Scripts**: 4
- **Configuration Files**: 3

## 🔄 Documentation Updates

This documentation is maintained alongside the codebase. When making changes:

1. Update relevant documentation
2. Keep examples current
3. Update version numbers
4. Test all examples
5. Review for accuracy

## 📞 Getting Help

If you can't find what you need:

1. Check this index for the right document
2. Search within documents (Ctrl+F / Cmd+F)
3. Review the [TESTING_OVERVIEW.md](TESTING_OVERVIEW.md) decision tree
4. Check service logs for runtime issues
5. Review health endpoints for service status

## 🎯 Documentation Goals

Our documentation aims to:

- ✅ Be comprehensive yet concise
- ✅ Provide practical examples
- ✅ Support multiple learning styles
- ✅ Enable self-service troubleshooting
- ✅ Stay up-to-date with code changes

---

**Last Updated**: November 2025

**Maintained By**: Products Stream Team
