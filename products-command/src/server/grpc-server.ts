import * as grpc from '@grpc/grpc-js';
import { CreateProductCommand, CreateProductResponse } from '../generated/products_pb';
import { DatabaseConnection } from '../database/connection';
import { Logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';
import { CreateProductCommandHandler } from '../commands';
import { KafkaEventPublisher, EventMetadata } from '../events';

export class ProductsCommandServer {
  private dbConnection: DatabaseConnection;
  private commandHandler: CreateProductCommandHandler;
  private eventPublisher: KafkaEventPublisher;
  private logger: Logger;

  constructor(dbConnection: DatabaseConnection, eventPublisher: KafkaEventPublisher) {
    this.dbConnection = dbConnection;
    this.commandHandler = new CreateProductCommandHandler(dbConnection);
    this.eventPublisher = eventPublisher;
    this.logger = new Logger('ProductsCommandServer');
  }

  async createProduct(
    call: grpc.ServerUnaryCall<CreateProductCommand, CreateProductResponse>,
    callback: grpc.sendUnaryData<CreateProductResponse>
  ): Promise<void> {
    const correlationId = uuidv4();
    const request = call.request;
    
    this.logger.info('Received CreateProduct gRPC request', {
      correlationId,
      name: request.getName(),
      description: request.getDescription(),
      metadata: call.metadata.getMap()
    });

    try {
      // Prepare command data
      const commandData = {
        name: request.getName(),
        description: request.getDescription()
      };

      // Execute command through handler
      const result = await this.commandHandler.handle(commandData, correlationId);

      // Publish event
      const eventMetadata: EventMetadata = {
        correlationId,
        causationId: correlationId,
        userId: this.extractUserId(call.metadata)
      };

      await this.eventPublisher.publishWithRetry(
        {
          productId: result.productId,
          name: result.name,
          description: result.description
        },
        eventMetadata
      );

      // Create successful response
      const response = new CreateProductResponse();
      response.setProductId(result.productId);
      response.setStatus('SUCCESS');

      this.logger.info('CreateProduct request completed successfully', {
        correlationId,
        productId: result.productId,
        name: result.name
      });

      callback(null, response);

    } catch (error) {
      this.logger.error('CreateProduct request failed', {
        correlationId,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined
      });

      // Handle different types of errors with appropriate gRPC status codes
      const grpcError = this.mapErrorToGrpcStatus(error, correlationId);
      callback(grpcError);
    }
  }

  private extractUserId(metadata: grpc.Metadata): string | undefined {
    // Extract user ID from gRPC metadata if available
    const userIdValues = metadata.get('user-id');
    return userIdValues.length > 0 ? userIdValues[0].toString() : undefined;
  }

  private mapErrorToGrpcStatus(error: any, correlationId: string): Error {
    const grpcError = new Error();
    
    if (error.validationErrors) {
      // Validation errors
      grpcError.message = `Validation failed: ${error.message}`;
      (grpcError as any).code = grpc.status.INVALID_ARGUMENT;
      (grpcError as any).details = JSON.stringify({
        correlationId,
        validationErrors: error.validationErrors
      });
    } else if (error.message?.includes('already exists')) {
      // Conflict errors
      grpcError.message = 'Product already exists';
      (grpcError as any).code = grpc.status.ALREADY_EXISTS;
    } else if (error.message?.includes('database') || error.message?.includes('connection')) {
      // Database/infrastructure errors
      grpcError.message = 'Service temporarily unavailable';
      (grpcError as any).code = grpc.status.UNAVAILABLE;
      (grpcError as any).details = JSON.stringify({
        correlationId,
        retryable: true
      });
    } else if (error.message?.includes('Event publishing failed')) {
      // Event publishing errors
      grpcError.message = 'Failed to publish event';
      (grpcError as any).code = grpc.status.INTERNAL;
      (grpcError as any).details = JSON.stringify({
        correlationId,
        retryable: true
      });
    } else {
      // Generic internal errors
      grpcError.message = 'Internal server error';
      (grpcError as any).code = grpc.status.INTERNAL;
      (grpcError as any).details = JSON.stringify({
        correlationId
      });
    }

    return grpcError;
  }
}