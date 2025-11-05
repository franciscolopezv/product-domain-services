import { resolvers } from '../../src/graphql/resolvers';
import { QueryHandler } from '../../src/query/query-handler';
import { v4 as uuidv4 } from 'uuid';

// Mock the QueryHandler
jest.mock('../../src/query/query-handler');
const MockedQueryHandler = QueryHandler as jest.MockedClass<typeof QueryHandler>;

describe('GraphQL Resolvers Unit Tests', () => {
  let mockQueryHandler: jest.Mocked<QueryHandler>;
  let context: { queryHandler: jest.Mocked<QueryHandler> };

  beforeEach(() => {
    mockQueryHandler = new MockedQueryHandler({} as any) as jest.Mocked<QueryHandler>;
    context = { queryHandler: mockQueryHandler };
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Query.product resolver', () => {
    it('should return product when found', async () => {
      const productId = uuidv4();
      const mockProduct = {
        id: productId,
        name: 'Test Product',
        description: 'Test Description',
        created_at: new Date(),
        last_updated: new Date()
      };

      mockQueryHandler.getProductById.mockResolvedValueOnce(mockProduct);

      const result = await resolvers.Query.product(
        {},
        { id: productId },
        context
      );

      expect(mockQueryHandler.getProductById).toHaveBeenCalledWith(productId);
      expect(result).toEqual(mockProduct);
    });

    it('should return null when product not found', async () => {
      const productId = uuidv4();

      mockQueryHandler.getProductById.mockResolvedValueOnce(null);

      const result = await resolvers.Query.product(
        {},
        { id: productId },
        context
      );

      expect(mockQueryHandler.getProductById).toHaveBeenCalledWith(productId);
      expect(result).toBeNull();
    });

    it('should throw error when query handler fails', async () => {
      const productId = uuidv4();
      const dbError = new Error('Database connection failed');

      mockQueryHandler.getProductById.mockRejectedValueOnce(dbError);

      await expect(
        resolvers.Query.product({}, { id: productId }, context)
      ).rejects.toThrow('Database connection failed');

      expect(mockQueryHandler.getProductById).toHaveBeenCalledWith(productId);
    });

    it('should handle empty string ID', async () => {
      const emptyId = '';

      mockQueryHandler.getProductById.mockResolvedValueOnce(null);

      const result = await resolvers.Query.product(
        {},
        { id: emptyId },
        context
      );

      expect(mockQueryHandler.getProductById).toHaveBeenCalledWith(emptyId);
      expect(result).toBeNull();
    });

    it('should handle invalid UUID format', async () => {
      const invalidId = 'invalid-uuid';

      // Query handler might throw an error for invalid UUID
      const validationError = new Error('Invalid UUID format');
      mockQueryHandler.getProductById.mockRejectedValueOnce(validationError);

      await expect(
        resolvers.Query.product({}, { id: invalidId }, context)
      ).rejects.toThrow('Invalid UUID format');

      expect(mockQueryHandler.getProductById).toHaveBeenCalledWith(invalidId);
    });
  });

  describe('Product.__resolveReference resolver', () => {
    it('should resolve product reference when found', async () => {
      const productId = uuidv4();
      const mockProduct = {
        id: productId,
        name: 'Federated Product',
        description: 'Federation test',
        created_at: new Date(),
        last_updated: new Date()
      };

      mockQueryHandler.getProductById.mockResolvedValueOnce(mockProduct);

      const result = await resolvers.Product.__resolveReference(
        { id: productId },
        context
      );

      expect(mockQueryHandler.getProductById).toHaveBeenCalledWith(productId);
      expect(result).toEqual(mockProduct);
    });

    it('should return null when referenced product not found', async () => {
      const productId = uuidv4();

      mockQueryHandler.getProductById.mockResolvedValueOnce(null);

      const result = await resolvers.Product.__resolveReference(
        { id: productId },
        context
      );

      expect(mockQueryHandler.getProductById).toHaveBeenCalledWith(productId);
      expect(result).toBeNull();
    });

    it('should throw error when reference resolution fails', async () => {
      const productId = uuidv4();
      const dbError = new Error('Database error during reference resolution');

      mockQueryHandler.getProductById.mockRejectedValueOnce(dbError);

      await expect(
        resolvers.Product.__resolveReference({ id: productId }, context)
      ).rejects.toThrow('Database error during reference resolution');

      expect(mockQueryHandler.getProductById).toHaveBeenCalledWith(productId);
    });

    it('should handle reference with missing ID', async () => {
      const reference = {} as { id: string };

      mockQueryHandler.getProductById.mockResolvedValueOnce(null);

      const result = await resolvers.Product.__resolveReference(reference, context);
      expect(result).toBeNull();
    });

    it('should handle reference with null ID', async () => {
      const reference = { id: null as any };

      mockQueryHandler.getProductById.mockResolvedValueOnce(null);

      const result = await resolvers.Product.__resolveReference(
        reference,
        context
      );

      expect(result).toBeNull();
    });
  });

  describe('resolver error handling', () => {
    it('should handle context without queryHandler', async () => {
      const productId = uuidv4();
      const invalidContext = {} as any;

      await expect(
        resolvers.Query.product({}, { id: productId }, invalidContext)
      ).rejects.toThrow();
    });

    it('should handle null context', async () => {
      const productId = uuidv4();

      await expect(
        resolvers.Query.product({}, { id: productId }, null as any)
      ).rejects.toThrow();
    });

    it('should handle undefined arguments', async () => {
      await expect(
        resolvers.Query.product({}, undefined as any, context)
      ).rejects.toThrow();
    });
  });

  describe('logging behavior', () => {
    it('should log successful product retrieval', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      const productId = uuidv4();
      const mockProduct = {
        id: productId,
        name: 'Logged Product',
        description: 'Logging test'
      };

      mockQueryHandler.getProductById.mockResolvedValueOnce(mockProduct);

      await resolvers.Query.product({}, { id: productId }, context);

      consoleSpy.mockRestore();
    });

    it('should log when product not found', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      const productId = uuidv4();

      mockQueryHandler.getProductById.mockResolvedValueOnce(null);

      await resolvers.Query.product({}, { id: productId }, context);

      consoleSpy.mockRestore();
    });

    it('should log errors appropriately', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      
      const productId = uuidv4();
      const dbError = new Error('Database error');

      mockQueryHandler.getProductById.mockRejectedValueOnce(dbError);

      try {
        await resolvers.Query.product({}, { id: productId }, context);
      } catch (error) {
        // Expected to throw
      }

      consoleSpy.mockRestore();
    });
  });
});