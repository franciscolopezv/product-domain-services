import { DatabaseConnection } from '../database/connection';
import { EventProjector } from '../events/event-projector';
import { logger } from '../utils/logger';

export interface HealthStatus {
  status: 'healthy' | 'unhealthy';
  timestamp: string;
  services: {
    database: {
      status: 'healthy' | 'unhealthy';
      message?: string;
    };
    eventProjector?: {
      status: 'healthy' | 'unhealthy';
      message?: string;
      consumerGroupId?: string;
    };
  };
}

export class HealthCheck {
  constructor(
    private db: DatabaseConnection,
    private eventProjector?: EventProjector
  ) {}

  async getHealthStatus(): Promise<HealthStatus> {
    const timestamp = new Date().toISOString();
    
    try {
      // Check database health
      const dbHealthy = await this.db.healthCheck();
      
      // Check event projector health
      let projectorHealthy = true;
      let projectorMessage = 'Event projector not configured';
      let consumerGroupId: string | undefined;

      if (this.eventProjector) {
        projectorHealthy = this.eventProjector.isProjectorRunning();
        projectorMessage = projectorHealthy 
          ? 'Event projector is running' 
          : 'Event projector is not running';
        consumerGroupId = this.eventProjector.getConsumerGroupId();
      }

      const overallHealthy = dbHealthy && projectorHealthy;
      
      const healthStatus: HealthStatus = {
        status: overallHealthy ? 'healthy' : 'unhealthy',
        timestamp,
        services: {
          database: {
            status: dbHealthy ? 'healthy' : 'unhealthy',
            message: dbHealthy ? 'Database connection is healthy' : 'Database connection failed'
          }
        }
      };

      // Add event projector status if configured
      if (this.eventProjector) {
        healthStatus.services.eventProjector = {
          status: projectorHealthy ? 'healthy' : 'unhealthy',
          message: projectorMessage,
          consumerGroupId
        };
      }

      logger.info('Health check completed', { 
        status: healthStatus.status,
        database: healthStatus.services.database.status,
        eventProjector: healthStatus.services.eventProjector?.status
      });

      return healthStatus;
    } catch (error) {
      logger.error('Health check failed', { 
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
      
      return {
        status: 'unhealthy',
        timestamp,
        services: {
          database: {
            status: 'unhealthy',
            message: error instanceof Error ? error.message : 'Unknown error'
          }
        }
      };
    }
  }
}