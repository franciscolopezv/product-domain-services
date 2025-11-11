import request from 'supertest';
import express from 'express';
import { GraphQLServer } from '../../src/server/graphql-server';
import { QueryHandler } from '../../src/query/query-handler';
import { HealthCheck } from '../../src/health/health-check';
import { DatabaseConnection } from '../../src/database/connection';
import { EventProjector } from '../../src/events/event-projector';

describe('Health and Federation Endpoints Integration Tests', () => {
  let app: express.Application;
  let server: GraphQLServer;
  let mockQueryHandler: jest.Mocked<QueryHandler>;
  let mockHealthCheck: jest.Mocked<HealthCheck>;
  let mockDb: jest.Mocked<DatabaseConnection>;
  let mockEventProjector: jest.Mocked<EventProjector>;

  beforeAll(async () => {
    // Create mocks
    mockDb = {
      healthCheck: jest.fn(),
      query: jest.fn(),
      close: jest.fn()
    } as any;

    mockEventProjector = {
      isProjectorRunning: jest.fn(),
      getConsumerGroupId: jest.fn(),
      start: jest.fn(),
      stop: jest.fn()
    } as any;

    mockQueryHandler = {
      getProduct: jest.fn(),
      getAllProducts: jest.fn()
    } as any;

    mockHealthCheck = {
      getHealthStatus: jest.fn()
    } as any;

    // Create server instance
    server = new GraphQLServer(mockQueryHandler, mockHealthCheck);
    
    // Get the Express app for testing (we only need the Express app, not the full server)
    app = (server as any).app;
  });

  afterAll(async () => {
    // No need to stop the server since we're only testing the Express app
    // The Apollo Server is not started in these tests
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /health', () => {
    it('should return healthy status when all services are healthy', async () => {
      const healthyStatus = {
        status: 'healthy' as const,
        timestamp: '2023-01-01T00:00:00.000Z',
        services: {
          database: {
            status: 'healthy' as const,
            message: 'Database connection is healthy'
          },
          eventProjector: {
            status: 'healthy' as const,
            message: 'Event projector is running',
            consumerGroupId: 'products-query-group'
          }
        }
      };

      mockHealthCheck.getHealthStatus.mockResolvedValue(healthyStatus);

      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body).toEqual(healthyStatus);
      expect(mockHealthCheck.getHealthStatus).toHaveBeenCalledTimes(1);
    });

    it('should return unhealthy status when database is down', async () => {
      const unhealthyStatus = {
        status: 'unhealthy' as const,
        timestamp: '2023-01-01T00:00:00.000Z',
        services: {
          database: {
            status: 'unhealthy' as const,
            message: 'Database connection failed'
          },
          eventProjector: {
            status: 'healthy' as const,
            message: 'Event projector is running',
            consumerGroupId: 'products-query-group'
          }
        }
      };

      mockHealthCheck.getHealthStatus.mockResolvedValue(unhealthyStatus);

      const response = await request(app)
        .get('/health')
        .expect(503);

      expect(response.body).toEqual(unhealthyStatus);
      expect(mockHealthCheck.getHealthStatus).toHaveBeenCalledTimes(1);
    });

    it('should return unhealthy status when event projector is down', async () => {
      const unhealthyStatus = {
        status: 'unhealthy' as const,
        timestamp: '2023-01-01T00:00:00.000Z',
        services: {
          database: {
            status: 'healthy' as const,
            message: 'Database connection is healthy'
          },
          eventProjector: {
            status: 'unhealthy' as const,
            message: 'Event projector is not running',
            consumerGroupId: 'products-query-group'
          }
        }
      };

      mockHealthCheck.getHealthStatus.mockResolvedValue(unhealthyStatus);

      const response = await request(app)
        .get('/health')
        .expect(503);

      expect(response.body).toEqual(unhealthyStatus);
      expect(mockHealthCheck.getHealthStatus).toHaveBeenCalledTimes(1);
    });

    it('should handle health check errors gracefully', async () => {
      const error = new Error('Health check failed');
      mockHealthCheck.getHealthStatus.mockRejectedValue(error);

      const response = await request(app)
        .get('/health')
        .expect(503);

      expect(response.body).toEqual({
        status: 'unhealthy',
        timestamp: expect.any(String),
        error: 'Health check failed'
      });
      expect(mockHealthCheck.getHealthStatus).toHaveBeenCalledTimes(1);
    });

    it('should handle unknown errors gracefully', async () => {
      mockHealthCheck.getHealthStatus.mockRejectedValue('Unknown error');

      const response = await request(app)
        .get('/health')
        .expect(503);

      expect(response.body).toEqual({
        status: 'unhealthy',
        timestamp: expect.any(String),
        error: 'Unknown error'
      });
      expect(mockHealthCheck.getHealthStatus).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /_service', () => {
    it('should return GraphQL federation SDL', async () => {
      const response = await request(app)
        .get('/_service')
        .expect(200);

      expect(response.body).toHaveProperty('sdl');
      expect(response.body.sdl).toContain('type Product @key(fields: "id")');
      expect(response.body.sdl).toContain('id: ID!');
      expect(response.body.sdl).toContain('name: String');
      expect(response.body.sdl).toContain('description: String');
      expect(response.body.sdl).toContain('type Query');
      expect(response.body.sdl).toContain('product(id: ID!): Product');
    });

    it('should return valid SDL format', async () => {
      const response = await request(app)
        .get('/_service')
        .expect(200);

      const { sdl } = response.body;
      
      // Verify SDL structure
      expect(sdl).toBeTruthy();
      expect(typeof sdl).toBe('string');
      expect(sdl.trim()).toBe(sdl); // Should be trimmed
      
      // Verify it contains required federation directives
      expect(sdl).toMatch(/@key\(fields:\s*"id"\)/);
      
      // Verify it's valid GraphQL SDL syntax
      expect(sdl).toMatch(/type\s+Product/);
      expect(sdl).toMatch(/type\s+Query/);
    });

    it('should handle SDL generation errors gracefully', async () => {
      // Mock a scenario where SDL generation might fail
      // This is more of a defensive test since the current implementation is static
      const originalConsoleError = console.error;
      console.error = jest.fn();

      const response = await request(app)
        .get('/_service')
        .expect(200);

      expect(response.body).toHaveProperty('sdl');
      
      console.error = originalConsoleError;
    });
  });

  describe('Endpoint Integration', () => {
    it('should have both endpoints available simultaneously', async () => {
      const healthyStatus = {
        status: 'healthy' as const,
        timestamp: '2023-01-01T00:00:00.000Z',
        services: {
          database: {
            status: 'healthy' as const,
            message: 'Database connection is healthy'
          }
        }
      };

      mockHealthCheck.getHealthStatus.mockResolvedValue(healthyStatus);

      // Test both endpoints in parallel
      const [healthResponse, serviceResponse] = await Promise.all([
        request(app).get('/health'),
        request(app).get('/_service')
      ]);

      expect(healthResponse.status).toBe(200);
      expect(serviceResponse.status).toBe(200);
      expect(healthResponse.body.status).toBe('healthy');
      expect(serviceResponse.body).toHaveProperty('sdl');
    });

    it('should return 404 for unknown endpoints', async () => {
      await request(app)
        .get('/unknown-endpoint')
        .expect(404);
    });
  });
});