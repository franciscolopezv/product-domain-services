import { Kafka, Consumer, EachMessagePayload, KafkaMessage } from 'kafkajs';
import { logger } from '../utils/logger';
import { ProductCreatedEvent, EventProcessingResult } from './types';
import { DatabaseConnection } from '../database/connection';

export interface KafkaConsumerConfig {
  brokers: string[];
  groupId: string;
  clientId: string;
  topic: string;
  maxRetries?: number;
  retryDelayMs?: number;
}

export class KafkaEventConsumer {
  private kafka: Kafka;
  private consumer: Consumer;
  private config: KafkaConsumerConfig;
  private db: DatabaseConnection;
  private isRunning = false;
  private processedEvents = new Set<string>(); // In-memory deduplication cache

  constructor(config: KafkaConsumerConfig, db: DatabaseConnection) {
    this.config = {
      maxRetries: 3,
      retryDelayMs: 1000,
      ...config
    };
    this.db = db;

    this.kafka = new Kafka({
      clientId: this.config.clientId,
      brokers: this.config.brokers,
      retry: {
        initialRetryTime: 100,
        retries: 8
      }
    });

    this.consumer = this.kafka.consumer({
      groupId: this.config.groupId,
      sessionTimeout: 30000,
      heartbeatInterval: 3000,
      maxWaitTimeInMs: 5000,
      allowAutoTopicCreation: false
    });
  }

  async start(): Promise<void> {
    try {
      logger.info('Starting Kafka consumer...', { 
        groupId: this.config.groupId,
        topic: this.config.topic 
      });

      await this.consumer.connect();
      await this.consumer.subscribe({ 
        topic: this.config.topic,
        fromBeginning: false 
      });

      await this.consumer.run({
        eachMessage: async (payload: EachMessagePayload) => {
          await this.processMessage(payload);
        }
      });

      this.isRunning = true;
      logger.info('Kafka consumer started successfully');

    } catch (error) {
      logger.error('Failed to start Kafka consumer', { 
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
      throw error;
    }
  }

  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    try {
      logger.info('Stopping Kafka consumer...');
      await this.consumer.disconnect();
      this.isRunning = false;
      logger.info('Kafka consumer stopped successfully');
    } catch (error) {
      logger.error('Error stopping Kafka consumer', { 
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
      throw error;
    }
  }

  private async processMessage(payload: EachMessagePayload): Promise<void> {
    const { message, partition, topic } = payload;
    
    if (!message.value) {
      logger.warn('Received message with no value', { partition, topic });
      return;
    }

    let event: ProductCreatedEvent;
    let correlationId: string = 'unknown';

    try {
      // Parse the event
      const eventData = JSON.parse(message.value.toString());
      event = eventData as ProductCreatedEvent;
      correlationId = event.metadata?.correlationId || 'unknown';

      logger.info('Processing event', {
        eventId: event.eventId,
        eventType: event.eventType,
        correlationId,
        partition,
        offset: message.offset
      });

      // Check for duplicate processing (idempotency)
      if (await this.isEventAlreadyProcessed(event.eventId)) {
        logger.info('Event already processed, skipping', {
          eventId: event.eventId,
          correlationId
        });
        return;
      }

      // Process the event with retry logic
      const result = await this.processEventWithRetry(event);
      
      if (result.processed) {
        // Mark as processed for deduplication
        this.processedEvents.add(event.eventId);
        await this.markEventAsProcessed(event);
        
        logger.info('Event processed successfully', {
          eventId: event.eventId,
          correlationId
        });
      } else {
        logger.error('Failed to process event after retries', {
          eventId: event.eventId,
          correlationId,
          error: result.error
        });
        
        // Send to dead letter topic (implementation would depend on requirements)
        await this.handleDeadLetter(event, result.error || 'Unknown error');
      }

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Error processing message', {
        error: errorMessage,
        partition,
        offset: message.offset,
        correlationId: correlationId || 'unknown'
      });

      // For parsing errors, we might want to send to dead letter immediately
      if (error instanceof SyntaxError) {
        await this.handleDeadLetter(null, `JSON parsing error: ${errorMessage}`);
      }
    }
  }

  private async processEventWithRetry(event: ProductCreatedEvent): Promise<EventProcessingResult> {
    let lastError: string | undefined;

    for (let attempt = 1; attempt <= (this.config.maxRetries || 3); attempt++) {
      try {
        await this.processEvent(event);
        return {
          eventId: event.eventId,
          processed: true
        };
      } catch (error) {
        lastError = error instanceof Error ? error.message : 'Unknown error';
        
        logger.warn('Event processing attempt failed', {
          eventId: event.eventId,
          attempt,
          maxRetries: this.config.maxRetries,
          error: lastError
        });

        if (attempt < (this.config.maxRetries || 3)) {
          // Exponential backoff
          const delay = (this.config.retryDelayMs || 1000) * Math.pow(2, attempt - 1);
          await this.sleep(delay);
        }
      }
    }

    return {
      eventId: event.eventId,
      processed: false,
      error: lastError
    };
  }

  protected async processEvent(event: ProductCreatedEvent): Promise<void> {
    // This method will be implemented in the event projector
    // For now, we'll throw an error to indicate it needs implementation
    throw new Error('Event processing not implemented - will be handled by EventProjector');
  }

  private async isEventAlreadyProcessed(eventId: string): Promise<boolean> {
    // Check in-memory cache first
    if (this.processedEvents.has(eventId)) {
      return true;
    }

    // Check database for persistence across restarts
    try {
      const client = await this.db.getClient();
      const result = await client.query(
        'SELECT 1 FROM processed_events WHERE event_id = $1',
        [eventId]
      );
      return result.rows.length > 0;
    } catch (error) {
      logger.error('Error checking if event was processed', {
        eventId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      // In case of database error, assume not processed to avoid data loss
      return false;
    }
  }

  private async markEventAsProcessed(event: ProductCreatedEvent): Promise<void> {
    try {
      const client = await this.db.getClient();
      await client.query(
        `INSERT INTO processed_events (event_id, event_type, aggregate_id, processed_at) 
         VALUES ($1, $2, $3, NOW()) 
         ON CONFLICT (event_id) DO NOTHING`,
        [event.eventId, event.eventType, event.aggregateId]
      );
    } catch (error) {
      logger.error('Error marking event as processed', {
        eventId: event.eventId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      // Don't throw here as the event was processed successfully
    }
  }

  private async handleDeadLetter(event: ProductCreatedEvent | null, error: string): Promise<void> {
    // Log the dead letter event
    logger.error('Sending event to dead letter', {
      eventId: event?.eventId || 'unknown',
      eventType: event?.eventType || 'unknown',
      error
    });

    // In a production system, you might:
    // 1. Send to a dead letter topic
    // 2. Store in a dead letter table
    // 3. Send alerts to monitoring systems
    
    // For now, we'll just log it as this is a basic implementation
    // Future enhancement could implement actual dead letter topic publishing
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  public isConsumerRunning(): boolean {
    return this.isRunning;
  }

  public getConsumerGroupId(): string {
    return this.config.groupId;
  }
}