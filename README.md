# Products Microservice

A CQRS-based microservice system for managing product catalog operations with separate command and query services.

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
   curl http://localhost:50051/health
   
   # Query service health
   curl http://localhost:4000/health
   ```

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