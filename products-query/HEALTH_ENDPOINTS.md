# Health and Federation Endpoints

This document describes the health monitoring and GraphQL federation endpoints implemented in the Products Query Service.

## Endpoints

### Health Check Endpoint

**URL:** `GET /health`

**Purpose:** Provides health status information for the service and its dependencies.

**Response Format:**
```json
{
  "status": "healthy" | "unhealthy",
  "timestamp": "2023-01-01T00:00:00.000Z",
  "services": {
    "database": {
      "status": "healthy" | "unhealthy",
      "message": "Database connection is healthy"
    },
    "eventProjector": {
      "status": "healthy" | "unhealthy",
      "message": "Event projector is running",
      "consumerGroupId": "products-query-group"
    }
  }
}
```

**HTTP Status Codes:**
- `200 OK`: Service is healthy
- `503 Service Unavailable`: Service is unhealthy

**Health Checks:**
- **Database Connection**: Verifies PostgreSQL connection is active
- **Event Projector**: Checks if Kafka consumer is running (if configured)

### GraphQL Federation Service Endpoint

**URL:** `GET /_service`

**Purpose:** Provides the GraphQL Schema Definition Language (SDL) for Apollo Federation.

**Response Format:**
```json
{
  "sdl": "type Product @key(fields: \"id\") {\n  id: ID!\n  name: String\n  description: String\n}\n\ntype Query {\n  product(id: ID!): Product\n}"
}
```

**HTTP Status Codes:**
- `200 OK`: SDL returned successfully
- `500 Internal Server Error`: Error generating SDL

**Federation Schema:**
- Defines `Product` entity with `@key(fields: "id")` directive
- Exposes `product(id: ID!)` query
- Compatible with Apollo Federation v2

## Testing

### Automated Tests

Run the health endpoints integration tests:

```bash
npm test -- tests/integration/health-endpoints.integration.test.ts
```

**Test Coverage:**
- Health endpoint with healthy services
- Health endpoint with unhealthy database
- Health endpoint with unhealthy event projector
- Health endpoint error handling
- Federation service endpoint SDL validation
- Endpoint availability and error responses

### Manual Testing

Use the provided test script to verify endpoints on a running service:

```bash
# Start the service first
npm run dev

# In another terminal, run the test script
../test-health-endpoints.sh
```

**Manual Test Coverage:**
- Health endpoint accessibility
- Federation service endpoint accessibility
- GraphQL endpoint availability
- Non-existent endpoint handling (404)

## Implementation Details

### Health Check Logic

The health check implementation (`src/health/health-check.ts`) performs:

1. **Database Health Check**: Calls `DatabaseConnection.healthCheck()`
2. **Event Projector Health Check**: Verifies Kafka consumer is running
3. **Overall Status**: Combines individual service statuses

### Federation SDL

The federation SDL is statically defined in the GraphQL server and includes:

- Product entity definition with federation key
- Query type with product resolver
- Compatible with Apollo Federation specifications

### Error Handling

Both endpoints include comprehensive error handling:

- Graceful degradation on service failures
- Structured error responses
- Appropriate HTTP status codes
- Detailed logging for debugging

## Monitoring Integration

These endpoints are designed for integration with:

- **Health Monitoring**: Load balancers, Kubernetes health checks
- **Federation Gateway**: Apollo Federation gateway discovery
- **Observability**: Prometheus, DataDog, or other monitoring systems

## Configuration

The endpoints are automatically configured when the GraphQL server starts:

- Health endpoint: Available immediately
- Federation endpoint: Uses schema from `src/graphql/schema.ts`
- Port configuration: Follows service port settings (default: 4001)

## Security Considerations

- Health endpoint provides service status without sensitive data
- Federation endpoint exposes only schema structure
- No authentication required (suitable for infrastructure monitoring)
- Consider rate limiting in production environments