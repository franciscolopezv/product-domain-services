import * as http from 'http';
import { DatabaseConnection } from '../database/connection';
import { KafkaEventPublisher } from '../events';
import { Logger } from '../utils/logger';

export class HealthCheckServer {
  private server: http.Server;
  private dbConnection: DatabaseConnection;
  private eventPublisher: KafkaEventPublisher;
  private logger: Logger;

  constructor(dbConnection: DatabaseConnection, eventPublisher: KafkaEventPublisher) {
    this.dbConnection = dbConnection;
    this.eventPublisher = eventPublisher;
    this.logger = new Logger('HealthCheckServer');

    this.server = http.createServer(this.handleRequest.bind(this));
  }

  private async handleRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    if (req.url === '/health' && req.method === 'GET') {
      await this.handleHealthCheck(res);
    } else if (req.url === '/ready' && req.method === 'GET') {
      await this.handleReadinessCheck(res);
    } else {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Not found' }));
    }
  }

  private async handleHealthCheck(res: http.ServerResponse): Promise<void> {
    try {
      const health = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        service: 'products-command-service',
        version: process.env.npm_package_version || '1.0.0',
        uptime: process.uptime(),
        checks: {
          database: await this.checkDatabase(),
          kafka: this.checkKafka()
        }
      };

      const isHealthy = health.checks.database.healthy && health.checks.kafka.healthy;
      
      res.writeHead(isHealthy ? 200 : 503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(health, null, 2));

    } catch (error) {
      this.logger.error('Health check failed', { error });
      
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: error instanceof Error ? error.message : 'Unknown error'
      }));
    }
  }

  private async handleReadinessCheck(res: http.ServerResponse): Promise<void> {
    try {
      const dbCheck = await this.checkDatabase();
      const kafkaCheck = this.checkKafka();
      
      const isReady = dbCheck.healthy && kafkaCheck.healthy;
      
      const readiness = {
        status: isReady ? 'ready' : 'not ready',
        timestamp: new Date().toISOString(),
        checks: {
          database: dbCheck,
          kafka: kafkaCheck
        }
      };

      res.writeHead(isReady ? 200 : 503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(readiness, null, 2));

    } catch (error) {
      this.logger.error('Readiness check failed', { error });
      
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        status: 'not ready',
        timestamp: new Date().toISOString(),
        error: error instanceof Error ? error.message : 'Unknown error'
      }));
    }
  }

  private async checkDatabase(): Promise<{ healthy: boolean; message: string; responseTime?: number }> {
    const startTime = Date.now();
    
    try {
      await this.dbConnection.query('SELECT 1');
      const responseTime = Date.now() - startTime;
      
      return {
        healthy: true,
        message: 'Database connection is healthy',
        responseTime
      };
    } catch (error) {
      return {
        healthy: false,
        message: `Database connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  private checkKafka(): { healthy: boolean; message: string } {
    const isHealthy = this.eventPublisher.isHealthy();
    
    return {
      healthy: isHealthy,
      message: isHealthy ? 'Kafka producer is connected' : 'Kafka producer is not connected'
    };
  }

  start(port: number = 8080): void {
    this.server.listen(port, () => {
      this.logger.info(`Health check server started on port ${port}`);
    });
  }

  stop(): void {
    this.server.close(() => {
      this.logger.info('Health check server stopped');
    });
  }
}