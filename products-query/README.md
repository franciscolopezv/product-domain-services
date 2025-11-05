# Products Query Service

A GraphQL subgraph service that handles product queries in a CQRS architecture. This service consumes events from the products-command service and maintains a read-optimized database for efficient querying.

## Features

- **GraphQL Federation**: Apollo Server with federation support
- **Event Projection**: Kafka consumer for event-driven data synchronization
- **PostgreSQL Integration**: Optimized read database with connection pooling
- **Health Monitoring**: Built-in health checks and observability
- **Docker Support**: Containerized deployment with health checks

## Architecture

This service is part of a CQRS system:
- Consumes `ProductCreatedEvent` from Kafka
- Projects events to `products_projection` table
- Serves GraphQL queries for federated gateway
- Implements Apollo Federation with `@key` directive

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL (for read database)
- Kafka (for event consumption)

### Installation

```bash
npm install
```

### Development

```bash
# Start in development mode
npm run dev

# Build the project
npm run build

# Run tests
npm test

# Run with coverage
npm run test:coverage
```

### Environment Variables

```bash
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/products_read_db
KAFKA_BROKERS=localhost:9092
PORT=4000
LOG_LEVEL=info
NODE_ENV=development
```

### Docker

```bash
# Build image
docker build -t products-query .

# Run container
docker run -p 4000:4000 \
  -e DATABASE_URL=postgresql://postgres:postgres@host.docker.internal:5432/products_read_db \
  -e KAFKA_BROKERS=host.docker.internal:9092 \
  products-query
```

## GraphQL Schema

```graphql
type Product @key(fields: "id") {
  id: ID!
  name: String
  description: String
}

type Query {
  product(id: ID!): Product
}
```

## Health Checks

The service exposes health check information through Apollo Server's built-in health check endpoint:

- **Endpoint**: `/.well-known/apollo/server-health`
- **Method**: GET
- **Response**: 200 OK when healthy

## Logging

Structured JSON logging with Winston:
- Request/response logging
- Error tracking with context
- Performance metrics
- Correlation ID support

## Testing

```bash
# Unit tests
npm test

# Integration tests
npm run test:integration

# Watch mode
npm run test:watch
```

## Production Deployment

1. Build the application: `npm run build`
2. Set production environment variables
3. Run database migrations
4. Start with: `npm start`

## Monitoring

- Health checks via HTTP endpoint
- Structured logging for observability
- Database connection monitoring
- Kafka consumer lag tracking