import { DatabaseConnection } from '../src/database/connection';
import { KafkaEventPublisher } from '../src/events/kafka-producer';

// Global test setup
beforeAll(async () => {
  // Set test environment variables
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/products_write_db';
  process.env.KAFKA_BROKERS = process.env.TEST_KAFKA_BROKERS || 'localhost:9092';
  process.env.KAFKA_EVENTS_TOPIC = 'products_events_test';
});

// Helper function to clean up database
export async function cleanupDatabase(db: DatabaseConnection): Promise<void> {
  try {
    await db.query('DELETE FROM products_catalog WHERE 1=1');
  } catch (error) {
    // Ignore errors if table doesn't exist
  }
}

// Helper function to wait for Kafka
export async function waitForKafka(publisher: KafkaEventPublisher, maxRetries = 10): Promise<void> {
  for (let i = 0; i < maxRetries; i++) {
    try {
      await publisher.connect();
      if (publisher.isHealthy()) {
        return;
      }
    } catch (error) {
      if (i === maxRetries - 1) {
        throw error;
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
}