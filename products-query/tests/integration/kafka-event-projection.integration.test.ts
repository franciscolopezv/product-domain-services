import { DatabaseConnection } from '../../src/database/connection';
import { QueryHandler } from '../../src/query/query-handler';
import { v4 as uuidv4 } from 'uuid';

describe('Database Integration Tests', () => {
  let db: DatabaseConnection;
  let queryHandler: QueryHandler;

  beforeAll(async () => {
    // Set test environment
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = process.env.TEST_READ_DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/products_read_db';

    // Initialize database connection
    db = new DatabaseConnection();
    await db.connect();

    // Initialize query handler
    queryHandler = new QueryHandler(db);

    // Ensure test table exists
    await db.query(`
      CREATE TABLE IF NOT EXISTS products_projection (
        id UUID PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        created_at TIMESTAMP WITH TIME ZONE,
        last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
  });

  afterAll(async () => {
    if (db) {
      await db.disconnect();
    }
  });

  beforeEach(async () => {
    // Clean up projection table before each test
    await db.query('DELETE FROM products_projection WHERE 1=1');
  });

  describe('Database operations', () => {
    it('should insert and retrieve product data', async () => {
      const productId = uuidv4();
      const productName = 'Test Product';
      const productDescription = 'Test Description';

      // Insert test data
      await db.query(
        `INSERT INTO products_projection (id, name, description, created_at, last_updated)
         VALUES ($1, $2, $3, NOW(), NOW())`,
        [productId, productName, productDescription]
      );

      // Verify data was inserted
      const result = await db.query(
        'SELECT * FROM products_projection WHERE id = $1',
        [productId]
      );

      expect(result.length).toBe(1);
      const product = result[0];
      expect(product.id).toBe(productId);
      expect(product.name).toBe(productName);
      expect(product.description).toBe(productDescription);
      expect(product.created_at).toBeDefined();
      expect(product.last_updated).toBeDefined();
    });

    it('should handle products without description', async () => {
      const productId = uuidv4();
      const productName = 'Product Without Description';

      // Insert test data without description
      await db.query(
        `INSERT INTO products_projection (id, name, created_at, last_updated)
         VALUES ($1, $2, NOW(), NOW())`,
        [productId, productName]
      );

      const result = await db.query(
        'SELECT * FROM products_projection WHERE id = $1',
        [productId]
      );

      expect(result.length).toBe(1);
      const product = result[0];
      expect(product.name).toBe(productName);
      expect(product.description).toBeNull();
    });

    it('should query products using QueryHandler', async () => {
      const productId = uuidv4();
      const productName = 'QueryHandler Test Product';
      const productDescription = 'Test QueryHandler integration';

      // Insert test data
      await db.query(
        `INSERT INTO products_projection (id, name, description, created_at, last_updated)
         VALUES ($1, $2, $3, NOW(), NOW())`,
        [productId, productName, productDescription]
      );

      // Query using QueryHandler
      const product = await queryHandler.getProductById(productId);

      expect(product).not.toBeNull();
      expect(product!.id).toBe(productId);
      expect(product!.name).toBe(productName);
      expect(product!.description).toBe(productDescription);
    });

    it('should return null for non-existent products', async () => {
      const nonExistentId = uuidv4();

      const product = await queryHandler.getProductById(nonExistentId);

      expect(product).toBeNull();
    });

    it('should retrieve all products', async () => {
      const products = [
        { id: uuidv4(), name: 'Product 1', description: 'Description 1' },
        { id: uuidv4(), name: 'Product 2', description: 'Description 2' }
      ];

      // Insert test data
      for (const product of products) {
        await db.query(
          `INSERT INTO products_projection (id, name, description, created_at, last_updated)
           VALUES ($1, $2, $3, NOW(), NOW())`,
          [product.id, product.name, product.description]
        );
      }

      // Query all products
      const allProducts = await queryHandler.getAllProducts();

      expect(allProducts.length).toBe(2);
      expect(allProducts.map(p => p.name)).toContain('Product 1');
      expect(allProducts.map(p => p.name)).toContain('Product 2');
    });
  });
});