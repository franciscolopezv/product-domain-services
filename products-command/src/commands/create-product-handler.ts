import { PoolClient } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import { DatabaseConnection } from '../database/connection';
import { Logger } from '../utils/logger';

export interface CreateProductCommandData {
  name: string;
  description?: string;
}

export interface CreateProductResult {
  productId: string;
  name: string;
  description?: string;
  createdAt: Date;
}

export class CreateProductCommandHandler {
  private dbConnection: DatabaseConnection;
  private logger: Logger;

  constructor(dbConnection: DatabaseConnection) {
    this.dbConnection = dbConnection;
    this.logger = new Logger('CreateProductCommandHandler');
  }

  async handle(command: CreateProductCommandData, correlationId: string): Promise<CreateProductResult> {
    this.logger.info('Processing CreateProduct command', {
      correlationId,
      name: command.name,
      hasDescription: !!command.description
    });

    // Validate command
    this.validateCommand(command);

    // Execute command within transaction
    return await this.dbConnection.transaction(async (client: PoolClient) => {
      return await this.executeCommand(client, command, correlationId);
    });
  }

  private validateCommand(command: CreateProductCommandData): void {
    const errors: string[] = [];

    // Validate name
    if (!command.name || typeof command.name !== 'string') {
      errors.push('Product name is required and must be a string');
    } else {
      const trimmedName = command.name.trim();
      if (trimmedName.length === 0) {
        errors.push('Product name cannot be empty');
      } else if (trimmedName.length > 255) {
        errors.push('Product name must be 255 characters or less');
      }
    }

    // Validate description
    if (command.description !== undefined) {
      if (typeof command.description !== 'string') {
        errors.push('Product description must be a string');
      } else if (command.description.length > 1000) {
        errors.push('Product description must be 1000 characters or less');
      }
    }

    if (errors.length > 0) {
      const error = new Error(`Validation failed: ${errors.join(', ')}`);
      (error as any).validationErrors = errors;
      throw error;
    }
  }

  private async executeCommand(
    client: PoolClient,
    command: CreateProductCommandData,
    correlationId: string
  ): Promise<CreateProductResult> {
    const productId = uuidv4();
    const name = command.name.trim();
    const description = command.description?.trim() || null;
    const createdAt = new Date();

    this.logger.info('Persisting product to database', {
      correlationId,
      productId,
      name
    });

    const query = `
      INSERT INTO products_catalog (id, name, description, created_at, updated_at, version)
      VALUES ($1, $2, $3, $4, $4, 1)
      RETURNING id, name, description, created_at
    `;

    const values = [productId, name, description, createdAt];

    try {
      const result = await client.query(query, values);
      const row = result.rows[0];

      const productResult: CreateProductResult = {
        productId: row.id,
        name: row.name,
        description: row.description,
        createdAt: row.created_at
      };

      this.logger.info('Product successfully persisted', {
        correlationId,
        productId: productResult.productId,
        name: productResult.name
      });

      return productResult;
    } catch (error) {
      this.logger.error('Failed to persist product to database', {
        correlationId,
        productId,
        error: error instanceof Error ? error.message : 'Unknown error',
        sqlState: (error as any).code
      });

      // Check for specific database errors
      if ((error as any).code === '23505') { // Unique violation
        throw new Error('Product with this ID already exists');
      }

      throw new Error('Failed to create product in database');
    }
  }
}