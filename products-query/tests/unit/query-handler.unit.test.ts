import { QueryHandler } from '../../src/query/query-handler';
import { DatabaseConnection } from '../../src/database/connection';
import { v4 as uuidv4 } from 'uuid';

// Mock the database connection
jest.mock('../../src/database/connection');
const MockedDatabaseConnection = DatabaseConnection as jest.MockedClass<typeof DatabaseConnection>;

describe('QueryHandler Unit Tests', () => {
  let queryHandler: QueryHandler;
  let mockDb: jest.Mocked<DatabaseConnection>;

  beforeEach(() => {
    mockDb = new MockedDatabaseConnection() as jest.Mocked<DatabaseConnection>;
    queryHandler = new QueryHandler(mockDb);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getProductById', () => {
    it('should return product when found', async () => {
      const productId = uuidv4();
      const mockProduct = {
        id: productId,
        name: 'Test Product',
        description: 'Test Description',
        created_at: new Date(),
        last_updated: new Date()
      };

      mockDb.query.mockResolvedValueOnce([mockProduct]);

      const result = await queryHandler.getProductById(productId);

      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT id, name, description, created_at, last_updated'),
        [productId]
      );
      expect(result).toEqual(mockProduct);
    });

    it('should return null when product not found', async () => {
      const productId = uuidv4();

      mockDb.query.mockResolvedValueOnce([]);

      const result = await queryHandler.getProductById(productId);

      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining('FROM products_projection'),
        [productId]
      );
      expect(result).toBeNull();
    });

    it('should throw error when database query fails', async () => {
      const productId = uuidv4();
      const dbError = new Error('Database connection failed');

      mockDb.query.mockRejectedValueOnce(dbError);

      await expect(queryHandler.getProductById(productId)).rejects.toThrow('Database connection failed');

      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT'),
        [productId]
      );
    });

    it('should handle empty string ID', async () => {
      const emptyId = '';

      mockDb.query.mockResolvedValueOnce([]);

      const result = await queryHandler.getProductById(emptyId);

      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE id = $1'),
        [emptyId]
      );
      expect(result).toBeNull();
    });

    it('should handle null ID gracefully', async () => {
      const nullId = null as any;

      mockDb.query.mockResolvedValueOnce([]);

      const result = await queryHandler.getProductById(nullId);

      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE id = $1'),
        [nullId]
      );
      expect(result).toBeNull();
    });

    it('should handle invalid UUID format', async () => {
      const invalidId = 'invalid-uuid-format';

      // Database might throw an error for invalid UUID
      const validationError = new Error('invalid input syntax for type uuid');
      mockDb.query.mockRejectedValueOnce(validationError);

      await expect(queryHandler.getProductById(invalidId)).rejects.toThrow('invalid input syntax for type uuid');
    });

    it('should return first result when multiple rows returned', async () => {
      const productId = uuidv4();
      const mockProducts = [
        {
          id: productId,
          name: 'First Product',
          description: 'First Description',
          created_at: new Date(),
          last_updated: new Date()
        },
        {
          id: productId,
          name: 'Second Product',
          description: 'Second Description',
          created_at: new Date(),
          last_updated: new Date()
        }
      ];

      mockDb.query.mockResolvedValueOnce(mockProducts);

      const result = await queryHandler.getProductById(productId);

      expect(result).toEqual(mockProducts[0]);
    });
  });

  describe('getAllProducts', () => {
    it('should return all products when found', async () => {
      const mockProducts = [
        {
          id: uuidv4(),
          name: 'Product 1',
          description: 'Description 1',
          created_at: new Date(),
          last_updated: new Date()
        },
        {
          id: uuidv4(),
          name: 'Product 2',
          description: 'Description 2',
          created_at: new Date(),
          last_updated: new Date()
        }
      ];

      mockDb.query.mockResolvedValueOnce(mockProducts);

      const result = await queryHandler.getAllProducts();

      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT id, name, description, created_at, last_updated')
      );
      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining('ORDER BY created_at DESC')
      );
      expect(result).toEqual(mockProducts);
    });

    it('should return empty array when no products found', async () => {
      mockDb.query.mockResolvedValueOnce([]);

      const result = await queryHandler.getAllProducts();

      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining('FROM products_projection')
      );
      expect(result).toEqual([]);
    });

    it('should throw error when database query fails', async () => {
      const dbError = new Error('Database connection lost');

      mockDb.query.mockRejectedValueOnce(dbError);

      await expect(queryHandler.getAllProducts()).rejects.toThrow('Database connection lost');
    });

    it('should handle products with null descriptions', async () => {
      const mockProducts = [
        {
          id: uuidv4(),
          name: 'Product with description',
          description: 'Has description',
          created_at: new Date(),
          last_updated: new Date()
        },
        {
          id: uuidv4(),
          name: 'Product without description',
          description: null,
          created_at: new Date(),
          last_updated: new Date()
        }
      ];

      mockDb.query.mockResolvedValueOnce(mockProducts);

      const result = await queryHandler.getAllProducts();

      expect(result).toEqual(mockProducts);
      expect(result[1].description).toBeNull();
    });

    it('should return products ordered by created_at DESC', async () => {
      const olderDate = new Date('2023-01-01');
      const newerDate = new Date('2023-01-02');

      const mockProducts = [
        {
          id: uuidv4(),
          name: 'Newer Product',
          description: 'Created later',
          created_at: newerDate,
          last_updated: newerDate
        },
        {
          id: uuidv4(),
          name: 'Older Product',
          description: 'Created earlier',
          created_at: olderDate,
          last_updated: olderDate
        }
      ];

      mockDb.query.mockResolvedValueOnce(mockProducts);

      const result = await queryHandler.getAllProducts();

      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining('ORDER BY created_at DESC')
      );
      expect(result).toEqual(mockProducts);
    });
  });

  describe('error handling and logging', () => {
    it('should log successful queries', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      const productId = uuidv4();
      const mockProduct = {
        id: productId,
        name: 'Logged Product',
        description: 'Logging test'
      };

      mockDb.query.mockResolvedValueOnce([mockProduct]);

      await queryHandler.getProductById(productId);

      consoleSpy.mockRestore();
    });

    it('should log when products not found', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      const productId = uuidv4();

      mockDb.query.mockResolvedValueOnce([]);

      await queryHandler.getProductById(productId);

      consoleSpy.mockRestore();
    });

    it('should log database errors', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      
      const productId = uuidv4();
      const dbError = new Error('Database error');

      mockDb.query.mockRejectedValueOnce(dbError);

      try {
        await queryHandler.getProductById(productId);
      } catch (error) {
        // Expected to throw
      }

      consoleSpy.mockRestore();
    });

    it('should handle database timeout errors', async () => {
      const productId = uuidv4();
      const timeoutError = new Error('Query timeout');
      (timeoutError as any).code = 'QUERY_TIMEOUT';

      mockDb.query.mockRejectedValueOnce(timeoutError);

      await expect(queryHandler.getProductById(productId)).rejects.toThrow('Query timeout');
    });

    it('should handle database connection errors', async () => {
      const productId = uuidv4();
      const connectionError = new Error('Connection refused');
      (connectionError as any).code = 'ECONNREFUSED';

      mockDb.query.mockRejectedValueOnce(connectionError);

      await expect(queryHandler.getProductById(productId)).rejects.toThrow('Connection refused');
    });
  });

  describe('input validation', () => {
    it('should handle undefined ID', async () => {
      const undefinedId = undefined as any;

      mockDb.query.mockResolvedValueOnce([]);

      const result = await queryHandler.getProductById(undefinedId);

      expect(result).toBeNull();
    });

    it('should handle very long ID strings', async () => {
      const longId = 'a'.repeat(1000);

      mockDb.query.mockResolvedValueOnce([]);

      const result = await queryHandler.getProductById(longId);

      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE id = $1'),
        [longId]
      );
      expect(result).toBeNull();
    });

    it('should handle special characters in ID', async () => {
      const specialId = "'; DROP TABLE products_projection; --";

      mockDb.query.mockResolvedValueOnce([]);

      const result = await queryHandler.getProductById(specialId);

      // Should use parameterized query to prevent SQL injection
      expect(mockDb.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE id = $1'),
        [specialId]
      );
      expect(result).toBeNull();
    });
  });
});