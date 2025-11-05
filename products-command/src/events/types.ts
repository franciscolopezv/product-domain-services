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

export interface EventPublishResult {
  eventId: string;
  published: boolean;
  partition?: number;
  offset?: string;
}