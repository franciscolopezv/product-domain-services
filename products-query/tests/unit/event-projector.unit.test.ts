import { EventProjector, EventProjectorConfig } from '../../src/events/event-projector';
import { DatabaseConnection } from '../../src/database/connection';
import { v4 as uuidv4 } from 'uuid';

// Mock the database connection and kafka consumer
jest.mock('../../src/database/connection');
jest.mock('../../src/events/kafka-consumer');

const MockedDatabaseConnection = DatabaseConnection as jest.MockedClass<typeof DatabaseConnection>;

describe('EventProjector Unit Tests', () => {
  let eventProjector: EventProjector;
  let mockDb: jest.Mocked<DatabaseConnection>;
  let mockConfig: EventProjectorConfig;

  beforeEach(() => {
    // Create a fresh mock for each test
    mockDb = new MockedDatabaseConnection() as jest.Mocked<DatabaseConnection>;
    mockDb.getClient = jest.fn().mockResolvedValue({
      query: jest.fn().mockResolvedValue({ rows: [] })
    });
    
    mockConfig = {
      kafka: {
        brokers: ['localhost:9092'],
        groupId: 'test-group',
        clientId: 'test-client',
        topic: 'test-topic'
      }
    };
    eventProjector = new EventProjector(mockConfig, mockDb);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('EventProjector initialization', () => {
    it('should initialize with correct configuration', () => {
      expect(eventProjector).toBeDefined();
      // Note: getConsumerGroupId requires the internal kafka consumer to be initialized
      // which happens during start(), so we can't test it in isolation here
    });

    it('should not be running initially', () => {
      expect(eventProjector.isProjectorRunning()).toBe(false);
    });

    it('should return null projection state when tracking disabled', async () => {
      const state = await eventProjector.getProjectionState();
      expect(state).toBeNull();
    });
  });

  describe('projection state tracking', () => {
    it('should enable projection state tracking when configured', () => {
      const configWithTracking: EventProjectorConfig = {
        kafka: {
          brokers: ['localhost:9092'],
          groupId: 'test-group',
          clientId: 'test-client',
          topic: 'test-topic'
        },
        enableProjectionStateTracking: true
      };
      
      const projectorWithTracking = new EventProjector(configWithTracking, mockDb);
      expect(projectorWithTracking).toBeDefined();
    });
  });

  describe('error handling', () => {
    it('should handle start errors gracefully', async () => {
      const dbError = new Error('Database connection failed');
      mockDb.getClient.mockRejectedValueOnce(dbError);

      await expect(eventProjector.start()).rejects.toThrow();
    });

    it('should handle stop when not running', async () => {
      // Should not throw when stopping a projector that's not running
      await expect(eventProjector.stop()).resolves.not.toThrow();
    });
  });

  describe('configuration validation', () => {
    it('should accept minimal configuration', () => {
      const minimalConfig: EventProjectorConfig = {
        kafka: {
          brokers: ['localhost:9092'],
          groupId: 'minimal-group',
          clientId: 'minimal-client',
          topic: 'minimal-topic'
        }
      };
      
      const minimalProjector = new EventProjector(minimalConfig, mockDb);
      expect(minimalProjector).toBeDefined();
    });

    it('should handle configuration with all options', () => {
      const fullConfig: EventProjectorConfig = {
        kafka: {
          brokers: ['broker1:9092', 'broker2:9092'],
          groupId: 'full-group',
          clientId: 'full-client',
          topic: 'full-topic',
          maxRetries: 5,
          retryDelayMs: 2000
        },
        enableProjectionStateTracking: true
      };
      
      const fullProjector = new EventProjector(fullConfig, mockDb);
      expect(fullProjector).toBeDefined();
    });
  });
});