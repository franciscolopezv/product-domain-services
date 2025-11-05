import { DatabaseConnection } from '../database/connection';
import { logger } from '../utils/logger';

export interface Product {
  id: string;
  name: string;
  description?: string;
  created_at?: Date;
  last_updated?: Date;
}

export class QueryHandler {
  constructor(private db: DatabaseConnection) {}

  async getProductById(id: string): Promise<Product | null> {
    try {
      logger.info('Querying product by ID', { productId: id });
      
      const query = `
        SELECT id, name, description, created_at, last_updated
        FROM products_projection
        WHERE id = $1
      `;
      
      const results = await this.db.query<Product>(query, [id]);
      
      if (results.length === 0) {
        logger.info('Product not found in projection', { productId: id });
        return null;
      }
      
      const product = results[0];
      logger.info('Product retrieved from projection', { 
        productId: id, 
        productName: product.name 
      });
      
      return product;
    } catch (error) {
      logger.error('Error querying product by ID', {
        productId: id,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  async getAllProducts(): Promise<Product[]> {
    try {
      logger.info('Querying all products');
      
      const query = `
        SELECT id, name, description, created_at, last_updated
        FROM products_projection
        ORDER BY created_at DESC
      `;
      
      const results = await this.db.query<Product>(query);
      
      logger.info('Retrieved all products from projection', { 
        count: results.length 
      });
      
      return results;
    } catch (error) {
      logger.error('Error querying all products', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }
}