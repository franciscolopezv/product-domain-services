import * as grpc from '@grpc/grpc-js';
import { ProductsCommandServiceService } from './generated/products_grpc_pb';
import { ProductsCommandServer } from './server/grpc-server';
import { DatabaseConnection } from './database/connection';
import { KafkaEventPublisher } from './events';
import { HealthCheckServer } from './health';
import { Logger } from './utils/logger';

const logger = new Logger('ProductsCommandService');

async function startServer() {
  let dbConnection: DatabaseConnection | null = null;
  let eventPublisher: KafkaEventPublisher | null = null;
  let healthCheckServer: HealthCheckServer | null = null;

  try {
    // Initialize database connection
    dbConnection = new DatabaseConnection();
    await dbConnection.connect();
    logger.info('Database connection established');

    // Initialize Kafka event publisher
    eventPublisher = new KafkaEventPublisher();
    await eventPublisher.connect();
    logger.info('Kafka event publisher connected');

    // Start health check server
    healthCheckServer = new HealthCheckServer(dbConnection, eventPublisher);
    const healthPort = parseInt(process.env.HEALTH_PORT || '8080');
    healthCheckServer.start(healthPort);

    // Create gRPC server
    const server = new grpc.Server();
    const commandServer = new ProductsCommandServer(dbConnection, eventPublisher);

    // Add service to server
    server.addService(ProductsCommandServiceService, {
      createProduct: commandServer.createProduct.bind(commandServer)
    });

    // Configure server binding
    const port = process.env.GRPC_PORT || '50051';
    const host = process.env.GRPC_HOST || '0.0.0.0';
    const address = `${host}:${port}`;

    server.bindAsync(
      address,
      grpc.ServerCredentials.createInsecure(),
      (error, port) => {
        if (error) {
          logger.error('Failed to bind server', { error: error.message });
          process.exit(1);
        }

        logger.info(`Products Command Service started on ${address}`);
        logger.info(`Health check server available on port ${healthPort}`);
        server.start();
      }
    );

    // Graceful shutdown
    const gracefulShutdown = async () => {
      logger.info('Shutting down gracefully...');
      
      server.tryShutdown(async () => {
        try {
          if (healthCheckServer) {
            healthCheckServer.stop();
            logger.info('Health check server stopped');
          }
          
          if (eventPublisher) {
            await eventPublisher.disconnect();
            logger.info('Kafka event publisher disconnected');
          }
          
          if (dbConnection) {
            await dbConnection.disconnect();
            logger.info('Database connection closed');
          }
          
          logger.info('Graceful shutdown completed');
          process.exit(0);
        } catch (error) {
          logger.error('Error during graceful shutdown', { error });
          process.exit(1);
        }
      });
    };

    process.on('SIGINT', gracefulShutdown);
    process.on('SIGTERM', gracefulShutdown);

  } catch (error) {
    logger.error('Failed to start server', { error });
    
    // Cleanup on startup failure
    try {
      if (healthCheckServer) {
        healthCheckServer.stop();
      }
      if (eventPublisher) {
        await eventPublisher.disconnect();
      }
      if (dbConnection) {
        await dbConnection.disconnect();
      }
    } catch (cleanupError) {
      logger.error('Error during startup cleanup', { error: cleanupError });
    }
    
    process.exit(1);
  }
}

startServer().catch((error) => {
  logger.error('Unhandled error during startup', { error });
  process.exit(1);
});