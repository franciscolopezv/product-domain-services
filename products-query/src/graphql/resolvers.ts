import { QueryHandler } from '../query/query-handler';
import { logger } from '../utils/logger';

export interface Context {
  queryHandler: QueryHandler;
}

export const resolvers = {
  Query: {
    product: async (_: any, { id }: { id: string }, context: Context) => {
      try {
        logger.info('GraphQL Query: product', { productId: id });
        const product = await context.queryHandler.getProductById(id);
        
        if (!product) {
          logger.info('Product not found', { productId: id });
          return null;
        }
        
        logger.info('Product retrieved successfully', { productId: id });
        return product;
      } catch (error) {
        logger.error('Error retrieving product', { 
          productId: id, 
          error: error instanceof Error ? error.message : 'Unknown error' 
        });
        throw error;
      }
    },
  },
  
  Product: {
    __resolveReference: async (reference: { id: string }, context: Context) => {
      try {
        logger.info('GraphQL Reference Resolution: Product', { productId: reference.id });
        const product = await context.queryHandler.getProductById(reference.id);
        
        if (!product) {
          logger.info('Product not found for reference resolution', { productId: reference.id });
          return null;
        }
        
        return product;
      } catch (error) {
        logger.error('Error resolving product reference', { 
          productId: reference.id, 
          error: error instanceof Error ? error.message : 'Unknown error' 
        });
        throw error;
      }
    },
  },
};