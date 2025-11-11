import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer';
import express from 'express';
import http from 'http';
import cors from 'cors';
import { schema } from '../graphql/schema';
import { QueryHandler } from '../query/query-handler';
import { HealthCheck } from '../health/health-check';
import { logger } from '../utils/logger';
import { Context } from '../graphql/resolvers';

export class GraphQLServer {
  private server: ApolloServer<Context>;
  private app: express.Application;
  private httpServer: http.Server;
  private queryHandler: QueryHandler;
  private healthCheck: HealthCheck;

  constructor(queryHandler: QueryHandler, healthCheck: HealthCheck) {
    this.queryHandler = queryHandler;
    this.healthCheck = healthCheck;
    this.app = express();
    this.httpServer = http.createServer(this.app);
    
    this.server = new ApolloServer<Context>({
      schema,
      introspection: process.env.NODE_ENV !== 'production',
      plugins: [
        ApolloServerPluginDrainHttpServer({ httpServer: this.httpServer }),
        {
          async requestDidStart() {
            return {
              async didResolveOperation(requestContext: any) {
                logger.info('GraphQL Operation', {
                  operationName: requestContext.request.operationName,
                  query: requestContext.request.query
                });
              },
              async didEncounterErrors(requestContext: any) {
                logger.error('GraphQL Errors', {
                  errors: requestContext.errors?.map((error: any) => ({
                    message: error.message,
                    path: error.path,
                    extensions: error.extensions
                  }))
                });
              }
            };
          }
        }
      ]
    });
    
    this.setupRoutes();
  }

  private setupRoutes(): void {
    // Health endpoint
    this.app.get('/health', async (_req, res) => {
      try {
        const healthStatus = await this.healthCheck.getHealthStatus();
        const statusCode = healthStatus.status === 'healthy' ? 200 : 503;
        res.status(statusCode).json(healthStatus);
      } catch (error) {
        logger.error('Health check endpoint error', {
          error: error instanceof Error ? error.message : 'Unknown error'
        });
        res.status(503).json({
          status: 'unhealthy',
          timestamp: new Date().toISOString(),
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    });

    // Federation service endpoint
    this.app.get('/_service', (_req, res) => {
      try {
        // Return the SDL (Schema Definition Language) for federation
        const sdl = `
          type Product @key(fields: "id") {
            id: ID!
            name: String
            description: String
          }

          type Query {
            product(id: ID!): Product
          }
        `;
        
        res.json({ sdl: sdl.trim() });
      } catch (error) {
        logger.error('Federation service endpoint error', {
          error: error instanceof Error ? error.message : 'Unknown error'
        });
        res.status(500).json({
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    });
  }

  async start(port: number = 4000): Promise<void> {
    try {
      await this.server.start();
      
      // Apply middleware
      this.app.use(
        '/graphql',
        cors<cors.CorsRequest>(),
        express.json(),
        expressMiddleware(this.server, {
          context: async (): Promise<Context> => ({
            queryHandler: this.queryHandler,
          }),
        })
      );

      // Start HTTP server
      await new Promise<void>((resolve) => {
        this.httpServer.listen({ port }, resolve);
      });

      logger.info(`GraphQL server ready at http://localhost:${port}/graphql`);
      logger.info(`Health endpoint available at http://localhost:${port}/health`);
      logger.info(`Federation service endpoint available at http://localhost:${port}/_service`);
    } catch (error) {
      logger.error('Failed to start GraphQL server', { 
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
      throw error;
    }
  }

  async stop(): Promise<void> {
    try {
      await this.server.stop();
      await new Promise<void>((resolve) => {
        this.httpServer.close(() => resolve());
      });
      logger.info('GraphQL server stopped');
    } catch (error) {
      logger.error('Error stopping GraphQL server', { 
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
      throw error;
    }
  }
}