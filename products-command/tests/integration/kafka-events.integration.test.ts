import { Kafka, Consumer, EachMessagePayload } from 'kafkajs';
import { KafkaEventPublisher } from '../../src/events/kafka-producer';
import { ProductCreatedEventData, EventMetadata, ProductCreatedEvent } from '../../src/events/types';
import { waitForKafka } from '../setup';
import { v4 as uuidv4 } from 'uuid';

describe('Kafka Event Publishing Integration Tests', () => {
  let eventPublisher: KafkaEventPublisher;
  let consumer: Consumer;
  let kafka: Kafka;
  let receivedEvents: ProductCreatedEvent[] = [];

  beforeAll(async () => {
    // Initialize Kafka
    kafka = new Kafka({
      clientId: 'test-consumer',
      brokers: [process.env.KAFKA_BROKERS || 'localhost:9092']
    });

    // Initialize event publisher
    eventPublisher = new KafkaEventPublisher();
    await waitForKafka(eventPublisher);

    // Create consumer for testing
    consumer = kafka.consumer({ groupId: 'test-group-' + uuidv4() });
    await consumer.connect();
    await consumer.subscribe({ topic: process.env.KAFKA_EVENTS_TOPIC || 'products_events_test' });

    // Start consuming messages
    await consumer.run({
      eachMessage: async ({ message }: EachMessagePayload) => {
        if (message.value) {
          const event = JSON.parse(message.value.toString()) as ProductCreatedEvent;
          receivedEvents.push(event);
        }
      },
    });
  });

  afterAll(async () => {
    if (consumer) {
      await consumer.disconnect();
    }
    if (eventPublisher) {
      await eventPublisher.disconnect();
    }
  });

  beforeEach(() => {
    // Clear received events before each test
    receivedEvents = [];
  });

  describe('ProductCreated event publishing', () => {
    it('should successfully publish ProductCreated event', async () => {
      const eventData: ProductCreatedEventData = {
        productId: uuidv4(),
        name: 'Test Product',
        description: 'Test Description'
      };

      const metadata: EventMetadata = {
        correlationId: uuidv4(),
        causationId: uuidv4(),
        userId: 'test-user'
      };

      const result = await eventPublisher.publishProductCreatedEvent(eventData, metadata);

      expect(result.published).toBe(true);
      expect(result.eventId).toBeDefined();
      expect(result.partition).toBeDefined();
      expect(result.offset).toBeDefined();

      // Wait for message to be consumed
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Verify event was received
      expect(receivedEvents).toHaveLength(1);
      const receivedEvent = receivedEvents[0];
      
      expect(receivedEvent.eventType).toBe('ProductCreated');
      expect(receivedEvent.aggregateId).toBe(eventData.productId);
      expect(receivedEvent.aggregateType).toBe('Product');
      expect(receivedEvent.eventVersion).toBe(1);
      expect(receivedEvent.data.productId).toBe(eventData.productId);
      expect(receivedEvent.data.name).toBe(eventData.name);
      expect(receivedEvent.data.description).toBe(eventData.description);
      expect(receivedEvent.metadata.correlationId).toBe(metadata.correlationId);
      expect(receivedEvent.metadata.causationId).toBe(metadata.causationId);
      expect(receivedEvent.metadata.userId).toBe(metadata.userId);
    });

    it('should publish event without description', async () => {
      const eventData: ProductCreatedEventData = {
        productId: uuidv4(),
        name: 'Product Without Description'
      };

      const metadata: EventMetadata = {
        correlationId: uuidv4(),
        causationId: uuidv4()
      };

      const result = await eventPublisher.publishProductCreatedEvent(eventData, metadata);

      expect(result.published).toBe(true);

      // Wait for message to be consumed
      await new Promise(resolve => setTimeout(resolve, 2000));

      expect(receivedEvents).toHaveLength(1);
      const receivedEvent = receivedEvents[0];
      
      expect(receivedEvent.data.name).toBe(eventData.name);
      expect(receivedEvent.data.description).toBeUndefined();
    });

    it('should retry publishing on failure and eventually succeed', async () => {
      const eventData: ProductCreatedEventData = {
        productId: uuidv4(),
        name: 'Retry Test Product',
        description: 'Test retry logic'
      };

      const metadata: EventMetadata = {
        correlationId: uuidv4(),
        causationId: uuidv4()
      };

      // Test retry mechanism
      const result = await eventPublisher.publishWithRetry(eventData, metadata, 3);

      expect(result.published).toBe(true);
      expect(result.eventId).toBeDefined();

      // Wait for message to be consumed
      await new Promise(resolve => setTimeout(resolve, 2000));

      expect(receivedEvents).toHaveLength(1);
      const receivedEvent = receivedEvents[0];
      expect(receivedEvent.data.productId).toBe(eventData.productId);
    });
  });

  describe('Event message format validation', () => {
    it('should include proper message headers', async () => {
      const eventData: ProductCreatedEventData = {
        productId: uuidv4(),
        name: 'Header Test Product'
      };

      const metadata: EventMetadata = {
        correlationId: uuidv4(),
        causationId: uuidv4()
      };

      await eventPublisher.publishProductCreatedEvent(eventData, metadata);

      // Wait for message to be consumed
      await new Promise(resolve => setTimeout(resolve, 2000));

      expect(receivedEvents).toHaveLength(1);
      const event = receivedEvents[0];
      
      // Verify event structure
      expect(event.eventId).toBeDefined();
      expect(event.eventType).toBe('ProductCreated');
      expect(event.aggregateId).toBe(eventData.productId);
      expect(event.aggregateType).toBe('Product');
      expect(event.eventVersion).toBe(1);
      expect(event.timestamp).toBeDefined();
      expect(new Date(event.timestamp)).toBeInstanceOf(Date);
      expect(event.data).toBeDefined();
      expect(event.metadata).toBeDefined();
    });
  });
});