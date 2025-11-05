import { KafkaEventConsumer, KafkaConsumerConfig } from '../../src/events/kafka-consumer';
import { DatabaseConnection } from '../../src/database/connection';
import { Kafka, Consumer } from 'kafkajs';
import { v4 as uuidv4 } from 'uuid';

// Mock kafkajs
jest.mock('kafkajs');
const MockedKafka = Kafka as jest.MockedClass<typeof Kafka>;

// Mock DatabaseConnection
jest.mock('../../src/database/connection');
const MockedDatabaseConnection = DatabaseConnection as jest.MockedClass<typeof DatabaseConnection>;

describe('KafkaEventConsumer Unit Tests', () => {
  let kafkaConsumer: KafkaEventConsumer;
  let mockDb: jest.Mocked<DatabaseConnection>;
  let mockKafka: jest.Mocked<Kafka>;
  let mockConsumer: jest.Mocked<Consumer>;
  let config: KafkaConsumerConfig;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();

    // Create mock instances
    mockDb = new MockedDatabaseConnection() as jest.Mocked<DatabaseConnection>;
    mockDb.getClient = jest.fn().mockResolvedValue({
      query: jest.fn().mockResolvedValue({ rows: [] })
    });

    mockConsumer = {
      connect: jest.fn(),
      disconnect: jest.fn(),
      subscribe: jest.fn(),
      run: jest.fn(),
      pause: jest.fn(),
      resume: jest.fn(),
      commitOffsets: jest.fn()
    } as any;

    mockKafka = {
      consumer: jest.fn().mockReturnValue(mockConsumer)
    } as any;

    MockedKafka.mockImplementation(() => mockKafka);

    config = {
      brokers: ['localhost:9092'],
      groupId: 'test-group',
      clientId: 'test-client',
      topic: 'test-topic'
    };

    kafkaConsumer = new KafkaEventConsumer(config, mockDb);
  });

  describe('start', () => {
    it('should start Kafka consumer and subscribe to topic', async () => {
      mockConsumer.connect.mockResolvedValueOnce(undefined);
      mockConsumer.subscribe.mockResolvedValueOnce(undefined);
      mockConsumer.run.mockResolvedValueOnce(undefined);

      await kafkaConsumer.start();

      expect(mockKafka.consumer).toHaveBeenCalledWith({
        groupId: config.groupId,
        sessionTimeout: 30000,
        heartbeatInterval: 3000,
        maxWaitTimeInMs: 5000,
        allowAutoTopicCreation: false
      });
      expect(mockConsumer.connect).toHaveBeenCalled();
      expect(mockConsumer.subscribe).toHaveBeenCalledWith({
        topic: config.topic,
        fromBeginning: false
      });
      expect(mockConsumer.run).toHaveBeenCalled();
    });

    it('should handle connection failures', async () => {
      const connectionError = new Error('Failed to connect to Kafka');
      mockConsumer.connect.mockRejectedValueOnce(connectionError);

      await expect(kafkaConsumer.start()).rejects.toThrow('Failed to connect to Kafka');

      expect(mockConsumer.connect).toHaveBeenCalled();
      expect(mockConsumer.subscribe).not.toHaveBeenCalled();
    });

    it('should handle subscription failures', async () => {
      mockConsumer.connect.mockResolvedValueOnce(undefined);
      const subscriptionError = new Error('Failed to subscribe to topic');
      mockConsumer.subscribe.mockRejectedValueOnce(subscriptionError);

      await expect(kafkaConsumer.start()).rejects.toThrow('Failed to subscribe to topic');

      expect(mockConsumer.connect).toHaveBeenCalled();
      expect(mockConsumer.subscribe).toHaveBeenCalled();
      expect(mockConsumer.run).not.toHaveBeenCalled();
    });
  });

  describe('stop', () => {
    it('should stop Kafka consumer when running', async () => {
      // First start the consumer to set isRunning to true
      mockConsumer.connect.mockResolvedValueOnce(undefined);
      mockConsumer.subscribe.mockResolvedValueOnce(undefined);
      mockConsumer.run.mockResolvedValueOnce(undefined);
      await kafkaConsumer.start();

      // Now stop it
      mockConsumer.disconnect.mockResolvedValueOnce(undefined);
      await kafkaConsumer.stop();

      expect(mockConsumer.disconnect).toHaveBeenCalled();
    });

    it('should handle disconnection failures when running', async () => {
      // First start the consumer
      mockConsumer.connect.mockResolvedValueOnce(undefined);
      mockConsumer.subscribe.mockResolvedValueOnce(undefined);
      mockConsumer.run.mockResolvedValueOnce(undefined);
      await kafkaConsumer.start();

      // Now test disconnection failure
      const disconnectionError = new Error('Failed to disconnect');
      mockConsumer.disconnect.mockRejectedValueOnce(disconnectionError);

      await expect(kafkaConsumer.stop()).rejects.toThrow('Failed to disconnect');

      expect(mockConsumer.disconnect).toHaveBeenCalled();
    });

    it('should not disconnect if not running', async () => {
      // Consumer is not running initially, so stop should return early
      await kafkaConsumer.stop();

      expect(mockConsumer.disconnect).not.toHaveBeenCalled();
    });
  });

  describe('consumer state', () => {
    it('should not be running initially', () => {
      expect(kafkaConsumer.isConsumerRunning()).toBe(false);
    });

    it('should return correct consumer group ID', () => {
      expect(kafkaConsumer.getConsumerGroupId()).toBe(config.groupId);
    });

  });

  describe('configuration', () => {
    it('should initialize with provided configuration', () => {
      expect(kafkaConsumer).toBeDefined();
      expect(kafkaConsumer.getConsumerGroupId()).toBe(config.groupId);
    });

    it('should handle configuration with retry settings', () => {
      const configWithRetries: KafkaConsumerConfig = {
        ...config,
        maxRetries: 5,
        retryDelayMs: 2000
      };
      
      const consumerWithRetries = new KafkaEventConsumer(configWithRetries, mockDb);
      expect(consumerWithRetries).toBeDefined();
    });
  });

  describe('error handling', () => {
    it('should handle start errors gracefully', async () => {
      const connectionError = new Error('Connection failed');
      mockConsumer.connect.mockRejectedValueOnce(connectionError);

      await expect(kafkaConsumer.start()).rejects.toThrow('Connection failed');
    });

    it('should handle stop when not running', async () => {
      // Should handle gracefully when stopping a consumer that's not running
      await kafkaConsumer.stop();
      expect(mockConsumer.disconnect).not.toHaveBeenCalled();
    });
  });
});