import { DatabaseConnection } from './database/connection';
import { GraphQLServer } from './server/graphql-server';
import { QueryHandler } from './query/query-handler';
import { HealthCheck } from './health/health-check';
import { EventProjector } from './events/event-projector';
import { logger } from './utils/logger';

async function startServer() {
  try {
    logger.info('Starting Products Query Service...');

    // Initialize database connection
    const db = new DatabaseConnection();
    await db.connect();

    // Initialize query handler
    const queryHandler = new QueryHandler(db);

    // Initialize event projector
    const eventProjector = new EventProjector({
      kafka: {
        brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
        groupId: 'products-query-service',
        clientId: 'products-query-service',
        topic: process.env.KAFKA_EVENTS_TOPIC || 'products_events'
      },
      enableProjectionStateTracking: true
    }, db);

    // Initialize health check with event projector
    const healthCheck = new HealthCheck(db, eventProjector);

    // Start event projector
    await eventProjector.start();

    // Initialize and start GraphQL server
    const port = parseInt(process.env.PORT || '4000', 10);
    const graphqlServer = new GraphQLServer(queryHandler, healthCheck);
    
    await graphqlServer.start(port);

    logger.info('Products Query Service started successfully', { port });

    // Graceful shutdown handling
    const gracefulShutdown = async (signal: string) => {
      logger.info(`Received ${signal}, shutting down gracefully...`);
      
      try {
        await eventProjector.stop();
        await graphqlServer.stop();
        await db.disconnect();
        logger.info('Products Query Service shut down successfully');
        process.exit(0);
      } catch (error) {
        logger.error('Error during shutdown', { 
          error: error instanceof Error ? error.message : 'Unknown error' 
        });
        process.exit(1);
      }
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // Health check endpoint (for future HTTP server if needed)
    setInterval(async () => {
      const health = await healthCheck.getHealthStatus();
      if (health.status === 'unhealthy') {
        logger.warn('Service health check failed', { health });
      }
    }, 30000); // Check every 30 seconds

  } catch (error) {
    logger.error('Failed to start Products Query Service', { 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
    process.exit(1);
  }
}

// Start the server
startServer();