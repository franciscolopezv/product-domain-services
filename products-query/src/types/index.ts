export interface Product {
  id: string;
  name: string;
  description?: string;
  created_at?: Date;
  last_updated?: Date;
}

export interface ProductCreatedEvent {
  eventId: string;
  eventType: 'ProductCreated';
  aggregateId: string;
  aggregateType: 'Product';
  eventVersion: number;
  timestamp: string;
  data: {
    productId: string;
    name: string;
    description?: string;
  };
  metadata: {
    correlationId: string;
    causationId?: string;
    userId?: string;
  };
}

export interface DatabaseConfig {
  connectionString?: string;
  max?: number;
  idleTimeoutMillis?: number;
  connectionTimeoutMillis?: number;
}

export interface KafkaConfig {
  brokers: string[];
  groupId: string;
  clientId: string;
  topic: string;
}

export interface ServerConfig {
  port: number;
  host: string;
}