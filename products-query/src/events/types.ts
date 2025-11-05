export interface ProductCreatedEventData {
  productId: string;
  name: string;
  description?: string;
}

export interface EventMetadata {
  correlationId: string;
  causationId?: string;
  userId?: string;
}

export interface ProductCreatedEvent {
  eventId: string;
  eventType: 'ProductCreated';
  aggregateId: string;
  aggregateType: 'Product';
  eventVersion: number;
  timestamp: string;
  data: ProductCreatedEventData;
  metadata: EventMetadata;
}

export interface EventProcessingResult {
  eventId: string;
  processed: boolean;
  error?: string;
}

export interface ProcessedEvent {
  eventId: string;
  processedAt: Date;
  eventType: string;
  aggregateId: string;
}