import { ProductCreatedEventData, EventMetadata, ProductCreatedEvent } from '../../src/events/types';
import { v4 as uuidv4 } from 'uuid';

describe('Event Structure Unit Tests', () => {
  describe('ProductCreatedEvent structure', () => {
    it('should have correct event structure with all fields', () => {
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

      const event: ProductCreatedEvent = {
        eventId: uuidv4(),
        eventType: 'ProductCreated',
        aggregateId: eventData.productId,
        aggregateType: 'Product',
        eventVersion: 1,
        timestamp: new Date().toISOString(),
        data: eventData,
        metadata
      };

      // Verify event structure
      expect(event.eventId).toBeDefined();
      expect(event.eventType).toBe('ProductCreated');
      expect(event.aggregateId).toBe(eventData.productId);
      expect(event.aggregateType).toBe('Product');
      expect(event.eventVersion).toBe(1);
      expect(event.timestamp).toBeDefined();
      expect(new Date(event.timestamp)).toBeInstanceOf(Date);
      expect(event.data).toBe(eventData);
      expect(event.metadata).toBe(metadata);
    });

    it('should handle optional fields correctly', () => {
      const eventData: ProductCreatedEventData = {
        productId: uuidv4(),
        name: 'Test Product'
        // No description
      };

      const metadata: EventMetadata = {
        correlationId: uuidv4()
        // No causationId or userId
      };

      const event: ProductCreatedEvent = {
        eventId: uuidv4(),
        eventType: 'ProductCreated',
        aggregateId: eventData.productId,
        aggregateType: 'Product',
        eventVersion: 1,
        timestamp: new Date().toISOString(),
        data: eventData,
        metadata
      };

      expect(event.data.description).toBeUndefined();
      expect(event.metadata.causationId).toBeUndefined();
      expect(event.metadata.userId).toBeUndefined();
      expect(event.metadata.correlationId).toBeDefined();
    });

    it('should serialize to JSON correctly', () => {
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

      const event: ProductCreatedEvent = {
        eventId: uuidv4(),
        eventType: 'ProductCreated',
        aggregateId: eventData.productId,
        aggregateType: 'Product',
        eventVersion: 1,
        timestamp: new Date().toISOString(),
        data: eventData,
        metadata
      };

      const serialized = JSON.stringify(event);
      const deserialized = JSON.parse(serialized) as ProductCreatedEvent;

      expect(deserialized.eventId).toBe(event.eventId);
      expect(deserialized.eventType).toBe(event.eventType);
      expect(deserialized.data.productId).toBe(eventData.productId);
      expect(deserialized.data.name).toBe(eventData.name);
      expect(deserialized.data.description).toBe(eventData.description);
      expect(deserialized.metadata.correlationId).toBe(metadata.correlationId);
    });
  });
});