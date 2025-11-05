import { Kafka, Producer, ProducerRecord, RecordMetadata } from 'kafkajs';
import { v4 as uuidv4 } from 'uuid';
import { Logger } from '../utils/logger';
import { ProductCreatedEvent, ProductCreatedEventData, EventMetadata, EventPublishResult } from './types';

export class KafkaEventPublisher {
  private kafka: Kafka;
  private producer: Producer;
  private logger: Logger;
  private isConnected: boolean = false;

  constructor() {
    this.logger = new Logger('KafkaEventPublisher');
    
    const brokers = process.env.KAFKA_BROKERS?.split(',') || ['localhost:9092'];
    const clientId = process.env.KAFKA_CLIENT_ID || 'products-command-service';

    this.kafka = new Kafka({
      clientId,
      brokers,
      retry: {
        initialRetryTime: 100,
        retries: 8,
        maxRetryTime: 30000,
        factor: 2,
        multiplier: 2,
        restartOnFailure: async (e) => {
          this.logger.error('Kafka producer restart on failure', { error: e.message });
          return true;
        }
      }
    });

    this.producer = this.kafka.producer({
      maxInFlightRequests: 1,
      idempotent: true,
      transactionTimeout: 30000,
      retry: {
        initialRetryTime: 100,
        retries: 5
      }
    });

    // Set up error handling
    this.producer.on('producer.connect', () => {
      this.logger.info('Kafka producer connected');
      this.isConnected = true;
    });

    this.producer.on('producer.disconnect', () => {
      this.logger.warn('Kafka producer disconnected');
      this.isConnected = false;
    });

    this.producer.on('producer.network.request_timeout', (payload) => {
      this.logger.warn('Kafka producer request timeout', { payload });
    });
  }

  async connect(): Promise<void> {
    try {
      await this.producer.connect();
      this.logger.info('Kafka producer initialized successfully');
    } catch (error) {
      this.logger.error('Failed to connect Kafka producer', { 
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    try {
      await this.producer.disconnect();
      this.isConnected = false;
      this.logger.info('Kafka producer disconnected');
    } catch (error) {
      this.logger.error('Error disconnecting Kafka producer', { 
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
    }
  }

  async publishProductCreatedEvent(
    eventData: ProductCreatedEventData,
    metadata: EventMetadata
  ): Promise<EventPublishResult> {
    if (!this.isConnected) {
      throw new Error('Kafka producer is not connected');
    }

    const eventId = uuidv4();
    const event: ProductCreatedEvent = {
      eventId,
      eventType: 'ProductCreated',
      aggregateId: eventData.productId,
      aggregateType: 'Product',
      eventVersion: 1,
      timestamp: new Date().toISOString(),
      data: eventData,
      metadata
    };

    const topic = process.env.KAFKA_EVENTS_TOPIC || 'products_events';
    
    this.logger.info('Publishing ProductCreated event', {
      eventId,
      productId: eventData.productId,
      correlationId: metadata.correlationId,
      topic
    });

    try {
      const message = {
        key: eventData.productId, // Partition by product ID for ordering
        value: JSON.stringify(event),
        headers: {
          eventType: 'ProductCreated',
          eventId,
          correlationId: metadata.correlationId,
          timestamp: event.timestamp
        }
      };

      const record: ProducerRecord = {
        topic,
        messages: [message]
      };

      const result: RecordMetadata[] = await this.producer.send(record);
      const recordMetadata = result[0];

      const publishResult: EventPublishResult = {
        eventId,
        published: true,
        partition: recordMetadata.partition,
        offset: recordMetadata.offset
      };

      this.logger.info('ProductCreated event published successfully', {
        eventId,
        productId: eventData.productId,
        correlationId: metadata.correlationId,
        partition: recordMetadata.partition,
        offset: recordMetadata.offset
      });

      return publishResult;
    } catch (error) {
      this.logger.error('Failed to publish ProductCreated event', {
        eventId,
        productId: eventData.productId,
        correlationId: metadata.correlationId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      // Return failed result instead of throwing to allow for retry logic
      return {
        eventId,
        published: false
      };
    }
  }

  async publishWithRetry(
    eventData: ProductCreatedEventData,
    metadata: EventMetadata,
    maxRetries: number = 3
  ): Promise<EventPublishResult> {
    let lastError: Error | null = null;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const result = await this.publishProductCreatedEvent(eventData, metadata);
        
        if (result.published) {
          if (attempt > 1) {
            this.logger.info('Event published successfully after retry', {
              eventId: result.eventId,
              attempt,
              correlationId: metadata.correlationId
            });
          }
          return result;
        }
        
        // If not published but no exception, treat as retriable error
        lastError = new Error('Event publishing failed without exception');
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Unknown error');
        
        this.logger.warn('Event publishing attempt failed', {
          attempt,
          maxRetries,
          correlationId: metadata.correlationId,
          error: lastError.message
        });

        if (attempt < maxRetries) {
          // Exponential backoff
          const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    this.logger.error('Failed to publish event after all retries', {
      maxRetries,
      correlationId: metadata.correlationId,
      error: lastError?.message
    });

    throw lastError || new Error('Event publishing failed after all retries');
  }

  isHealthy(): boolean {
    return this.isConnected;
  }
}