import { DatabaseConnection } from '../database/connection';
import { KafkaEventConsumer, KafkaConsumerConfig } from './kafka-consumer';
import { ProductCreatedEvent } from './types';
import { logger } from '../utils/logger';

export interface EventProjectorConfig {
  kafka: KafkaConsumerConfig;
  enableProjectionStateTracking?: boolean;
}

export interface ProjectionState {
  lastProcessedOffset: string;
  lastProcessedTimestamp: Date;
  totalEventsProcessed: number;
  lastEventId: string;
}

export class EventProjector {
  private db: DatabaseConnection;
  private kafkaConsumer: KafkaEventConsumer;
  private config: EventProjectorConfig;
  private isRunning = false;

  constructor(config: EventProjectorConfig, db: DatabaseConnection) {
    this.config = config;
    this.db = db;
    
    // Create Kafka consumer with event processing capability
    this.kafkaConsumer = new KafkaEventConsumerWithProjection(
      config.kafka,
      db,
      this.handleProductCreatedEvent.bind(this)
    );
  }

  async start(): Promise<void> {
    try {
      logger.info('Starting Event Projector...');

      // Ensure database tables exist
      await this.ensureProjectionTables();

      // Start Kafka consumer
      await this.kafkaConsumer.start();

      this.isRunning = true;
      logger.info('Event Projector started successfully');

    } catch (error) {
      logger.error('Failed to start Event Projector', {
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
      logger.info('Stopping Event Projector...');
      await this.kafkaConsumer.stop();
      this.isRunning = false;
      logger.info('Event Projector stopped successfully');
    } catch (error) {
      logger.error('Error stopping Event Projector', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  private async ensureProjectionTables(): Promise<void> {
    try {
      const client = await this.db.getClient();
      
      // Ensure products_projection table exists
      await client.query(`
        CREATE TABLE IF NOT EXISTS products_projection (
          id UUID PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          description TEXT,
          created_at TIMESTAMP WITH TIME ZONE,
          last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )
      `);

      // Ensure processed_events table exists
      await client.query(`
        CREATE TABLE IF NOT EXISTS processed_events (
          event_id UUID PRIMARY KEY,
          event_type VARCHAR(100) NOT NULL,
          aggregate_id UUID NOT NULL,
          processed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        )
      `);

      // Create projection state table if tracking is enabled
      if (this.config.enableProjectionStateTracking) {
        await client.query(`
          CREATE TABLE IF NOT EXISTS projection_state (
            projection_name VARCHAR(100) PRIMARY KEY,
            last_processed_offset VARCHAR(100),
            last_processed_timestamp TIMESTAMP WITH TIME ZONE,
            total_events_processed BIGINT DEFAULT 0,
            last_event_id UUID,
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
          )
        `);
      }

      logger.info('Projection tables ensured');
    } catch (error) {
      logger.error('Error ensuring projection tables', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  private async handleProductCreatedEvent(event: ProductCreatedEvent): Promise<void> {
    const client = await this.db.getClient();
    
    try {
      // Start transaction for atomic projection update
      await client.query('BEGIN');

      logger.info('Projecting ProductCreatedEvent', {
        eventId: event.eventId,
        productId: event.data.productId,
        correlationId: event.metadata.correlationId
      });

      // Insert or update product in projection table
      await client.query(`
        INSERT INTO products_projection (id, name, description, created_at, last_updated)
        VALUES ($1, $2, $3, $4, NOW())
        ON CONFLICT (id) 
        DO UPDATE SET 
          name = EXCLUDED.name,
          description = EXCLUDED.description,
          last_updated = NOW()
      `, [
        event.data.productId,
        event.data.name,
        event.data.description || null,
        new Date(event.timestamp)
      ]);

      // Update projection state if tracking is enabled
      if (this.config.enableProjectionStateTracking) {
        await this.updateProjectionState(client, event);
      }

      // Commit transaction
      await client.query('COMMIT');

      logger.info('ProductCreatedEvent projected successfully', {
        eventId: event.eventId,
        productId: event.data.productId
      });

    } catch (error) {
      // Rollback transaction on error
      await client.query('ROLLBACK');
      
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Error projecting ProductCreatedEvent', {
        eventId: event.eventId,
        productId: event.data.productId,
        error: errorMessage
      });
      
      throw new Error(`Failed to project ProductCreatedEvent: ${errorMessage}`);
    }
  }

  private async updateProjectionState(client: any, event: ProductCreatedEvent): Promise<void> {
    try {
      await client.query(`
        INSERT INTO projection_state (
          projection_name, 
          last_processed_offset, 
          last_processed_timestamp, 
          total_events_processed, 
          last_event_id,
          updated_at
        )
        VALUES ('products_projection', $1, $2, 1, $3, NOW())
        ON CONFLICT (projection_name)
        DO UPDATE SET
          last_processed_offset = EXCLUDED.last_processed_offset,
          last_processed_timestamp = EXCLUDED.last_processed_timestamp,
          total_events_processed = projection_state.total_events_processed + 1,
          last_event_id = EXCLUDED.last_event_id,
          updated_at = NOW()
      `, [
        'unknown', // Kafka offset would need to be passed from consumer
        new Date(event.timestamp),
        event.eventId
      ]);
    } catch (error) {
      logger.warn('Failed to update projection state', {
        eventId: event.eventId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      // Don't throw here as projection state is optional
    }
  }

  public async getProjectionState(): Promise<ProjectionState | null> {
    if (!this.config.enableProjectionStateTracking) {
      return null;
    }

    try {
      const client = await this.db.getClient();
      const result = await client.query(
        'SELECT * FROM projection_state WHERE projection_name = $1',
        ['products_projection']
      );

      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];
      return {
        lastProcessedOffset: row.last_processed_offset,
        lastProcessedTimestamp: row.last_processed_timestamp,
        totalEventsProcessed: parseInt(row.total_events_processed),
        lastEventId: row.last_event_id
      };
    } catch (error) {
      logger.error('Error getting projection state', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return null;
    }
  }

  public isProjectorRunning(): boolean {
    return this.isRunning && this.kafkaConsumer.isConsumerRunning();
  }

  public getConsumerGroupId(): string {
    return this.kafkaConsumer.getConsumerGroupId();
  }
}

// Extended Kafka consumer that can handle event projection
class KafkaEventConsumerWithProjection extends KafkaEventConsumer {
  private eventHandler: (event: ProductCreatedEvent) => Promise<void>;

  constructor(
    config: KafkaConsumerConfig,
    db: DatabaseConnection,
    eventHandler: (event: ProductCreatedEvent) => Promise<void>
  ) {
    super(config, db);
    this.eventHandler = eventHandler;
  }

  // Override the processEvent method to use the provided event handler
  protected async processEvent(event: ProductCreatedEvent): Promise<void> {
    if (event.eventType === 'ProductCreated') {
      await this.eventHandler(event);
    } else {
      logger.warn('Unknown event type received', {
        eventType: event.eventType,
        eventId: event.eventId
      });
    }
  }
}