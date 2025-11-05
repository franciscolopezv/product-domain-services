import * as grpc from '@grpc/grpc-js';
import { ProductsCommandServiceClient } from '../../src/generated/products_grpc_pb';
import { CreateProductCommand, CreateProductResponse } from '../../src/generated/products_pb';
import { DatabaseConnection } from '../../src/database/connection';
import { KafkaEventPublisher } from '../../src/events/kafka-producer';
import { ProductsCommandServer } from '../../src/server/grpc-server';
import { cleanupDatabase, waitForKafka } from '../setup';

describe('gRPC Server Integration Tests', () => {
  let server: grpc.Server;
  let client: ProductsCommandServiceClient;
  let dbConnection: DatabaseConnection;
  let eventPublisher: KafkaEventPublisher;
  let serverPort: number;

  beforeAll(async () => {
    // Initialize database connection
    dbConnection = new DatabaseConnection();
    await dbConnection.connect();

    // Initialize Kafka event publisher
    eventPublisher = new KafkaEventPublisher();
    await waitForKafka(eventPublisher);

    // Create gRPC server
    const commandServer = new ProductsCommandServer(dbConnection, eventPublisher);
    server = new grpc.Server();
    
    // Add service implementation
    server.addService(require('../../src/generated/products_grpc_pb').ProductsCommandServiceService, {
      createProduct: commandServer.createProduct.bind(commandServer)
    });

    // Start server on random port
    serverPort = await new Promise((resolve, reject) => {
      server.bindAsync('127.0.0.1:0', grpc.ServerCredentials.createInsecure(), (error, port) => {
        if (error) {
          reject(error);
        } else {
          server.start();
          resolve(port);
        }
      });
    });

    // Create client
    client = new ProductsCommandServiceClient(
      `127.0.0.1:${serverPort}`,
      grpc.credentials.createInsecure()
    );
  });

  afterAll(async () => {
    // Cleanup
    if (client) {
      client.close();
    }
    if (server) {
      await new Promise<void>((resolve) => {
        server.tryShutdown(() => resolve());
      });
    }
    if (eventPublisher) {
      await eventPublisher.disconnect();
    }
    if (dbConnection) {
      await dbConnection.disconnect();
    }
  });

  beforeEach(async () => {
    // Clean database before each test
    await cleanupDatabase(dbConnection);
  });

  describe('CreateProduct gRPC endpoint', () => {
    it('should successfully create a product with valid data', (done) => {
      const request = new CreateProductCommand();
      request.setName('Test Product');
      request.setDescription('Test Description');

      client.createProduct(request, (error, response) => {
        try {
          expect(error).toBeNull();
          expect(response).toBeDefined();
          expect(response!.getStatus()).toBe('SUCCESS');
          expect(response!.getProductId()).toBeDefined();
          expect(response!.getProductId().length).toBeGreaterThan(0);
          done();
        } catch (testError) {
          done(testError);
        }
      });
    });

    it('should create product without description', (done) => {
      const request = new CreateProductCommand();
      request.setName('Product Without Description');

      client.createProduct(request, (error, response) => {
        try {
          expect(error).toBeNull();
          expect(response).toBeDefined();
          expect(response!.getStatus()).toBe('SUCCESS');
          expect(response!.getProductId()).toBeDefined();
          done();
        } catch (testError) {
          done(testError);
        }
      });
    });

    it('should return validation error for empty name', (done) => {
      const request = new CreateProductCommand();
      request.setName('');
      request.setDescription('Valid description');

      client.createProduct(request, (error, response) => {
        try {
          expect(error).toBeDefined();
          expect(error!.code).toBe(grpc.status.INVALID_ARGUMENT);
          expect(error!.message).toContain('Validation failed');
          expect(response).toBeUndefined();
          done();
        } catch (testError) {
          done(testError);
        }
      });
    });

    it('should return validation error for name too long', (done) => {
      const request = new CreateProductCommand();
      request.setName('a'.repeat(256)); // Exceeds 255 character limit
      request.setDescription('Valid description');

      client.createProduct(request, (error, response) => {
        try {
          expect(error).toBeDefined();
          expect(error!.code).toBe(grpc.status.INVALID_ARGUMENT);
          expect(error!.message).toContain('Validation failed');
          done();
        } catch (testError) {
          done(testError);
        }
      });
    });

    it('should return validation error for description too long', (done) => {
      const request = new CreateProductCommand();
      request.setName('Valid Product Name');
      request.setDescription('a'.repeat(1001)); // Exceeds 1000 character limit

      client.createProduct(request, (error, response) => {
        try {
          expect(error).toBeDefined();
          expect(error!.code).toBe(grpc.status.INVALID_ARGUMENT);
          expect(error!.message).toContain('Validation failed');
          done();
        } catch (testError) {
          done(testError);
        }
      });
    });
  });

  describe('Database persistence verification', () => {
    it('should persist product data to database', async () => {
      const request = new CreateProductCommand();
      request.setName('Database Test Product');
      request.setDescription('Database Test Description');

      // Create product via gRPC
      const response = await new Promise<CreateProductResponse>((resolve, reject) => {
        client.createProduct(request, (error, response) => {
          if (error) {
            reject(error);
          } else {
            resolve(response!);
          }
        });
      });

      expect(response.getStatus()).toBe('SUCCESS');
      const productId = response.getProductId();

      // Verify data in database
      const result = await dbConnection.query(
        'SELECT * FROM products_catalog WHERE id = $1',
        [productId]
      );

      expect(result.rows).toHaveLength(1);
      const product = result.rows[0];
      expect(product.name).toBe('Database Test Product');
      expect(product.description).toBe('Database Test Description');
      expect(product.version).toBe(1);
      expect(product.created_at).toBeDefined();
      expect(product.updated_at).toBeDefined();
    });
  });
});