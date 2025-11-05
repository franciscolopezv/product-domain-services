import { ApolloServer } from '@apollo/server';
import { DatabaseConnection } from '../../src/database/connection';
import { QueryHandler } from '../../src/query/query-handler';
import { schema } from '../../src/graphql/schema';
import { v4 as uuidv4 } from 'uuid';

describe('GraphQL Queries Integration Tests', () => {
  let server: ApolloServer;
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

    // Create Apollo Server
    server = new ApolloServer({
      schema,
    });

    await server.start();
  });

  afterAll(async () => {
    if (server) {
      await server.stop();
    }
    if (db) {
      await db.disconnect();
    }
  });

  beforeEach(async () => {
    // Clean up projection table before each test
    await db.query('DELETE FROM products_projection WHERE 1=1');
  });

  describe('Product query', () => {
    it('should return product data when product exists', async () => {
      const productId = uuidv4();
      const productName = 'Test Product';
      const productDescription = 'Test Description';

      // Insert test data directly into read database
      await db.query(
        `INSERT INTO products_projection (id, name, description, created_at, last_updated)
         VALUES ($1, $2, $3, NOW(), NOW())`,
        [productId, productName, productDescription]
      );

      const query = `
        query GetProduct($id: ID!) {
          product(id: $id) {
            id
            name
            description
          }
        }
      `;

      const response = await server.executeOperation({
        query,
        variables: { id: productId }
      }, {
        contextValue: { queryHandler }
      });

      expect(response.body.kind).toBe('single');
      if (response.body.kind === 'single') {
        expect(response.body.singleResult.errors).toBeUndefined();
        expect(response.body.singleResult.data).toBeDefined();
        
        const product = response.body.singleResult.data!.product as any;
        expect(product.id).toBe(productId);
        expect(product.name).toBe(productName);
        expect(product.description).toBe(productDescription);
      }
    });

    it('should return null when product does not exist', async () => {
      const nonExistentId = uuidv4();

      const query = `
        query GetProduct($id: ID!) {
          product(id: $id) {
            id
            name
            description
          }
        }
      `;

      const response = await server.executeOperation({
        query,
        variables: { id: nonExistentId }
      }, {
        contextValue: { queryHandler }
      });

      expect(response.body.kind).toBe('single');
      if (response.body.kind === 'single') {
        expect(response.body.singleResult.errors).toBeUndefined();
        expect(response.body.singleResult.data).toBeDefined();
        expect(response.body.singleResult.data!.product).toBeNull();
      }
    });

    it('should return product without description when description is null', async () => {
      const productId = uuidv4();
      const productName = 'Product Without Description';

      // Insert test data without description
      await db.query(
        `INSERT INTO products_projection (id, name, created_at, last_updated)
         VALUES ($1, $2, NOW(), NOW())`,
        [productId, productName]
      );

      const query = `
        query GetProduct($id: ID!) {
          product(id: $id) {
            id
            name
            description
          }
        }
      `;

      const response = await server.executeOperation({
        query,
        variables: { id: productId }
      }, {
        contextValue: { queryHandler }
      });

      expect(response.body.kind).toBe('single');
      if (response.body.kind === 'single') {
        expect(response.body.singleResult.errors).toBeUndefined();
        
        const product = response.body.singleResult.data!.product as any;
        expect(product.id).toBe(productId);
        expect(product.name).toBe(productName);
        expect(product.description).toBeNull();
      }
    });

    it('should handle invalid UUID format gracefully', async () => {
      const invalidId = 'invalid-uuid';

      const query = `
        query GetProduct($id: ID!) {
          product(id: $id) {
            id
            name
            description
          }
        }
      `;

      const response = await server.executeOperation({
        query,
        variables: { id: invalidId }
      }, {
        contextValue: { queryHandler }
      });

      expect(response.body.kind).toBe('single');
      if (response.body.kind === 'single') {
        // Should either return null or throw a proper error
        if (response.body.singleResult.errors) {
          expect(response.body.singleResult.errors.length).toBeGreaterThan(0);
        } else {
          expect(response.body.singleResult.data!.product).toBeNull();
        }
      }
    });
  });

  describe('Product reference resolution (Federation)', () => {
    it('should resolve product reference for federation', async () => {
      const productId = uuidv4();
      const productName = 'Federated Product';
      const productDescription = 'Federation Test';

      // Insert test data
      await db.query(
        `INSERT INTO products_projection (id, name, description, created_at, last_updated)
         VALUES ($1, $2, $3, NOW(), NOW())`,
        [productId, productName, productDescription]
      );

      const query = `
        query GetProductReference($representations: [_Any!]!) {
          _entities(representations: $representations) {
            ... on Product {
              id
              name
              description
            }
          }
        }
      `;

      const response = await server.executeOperation({
        query,
        variables: {
          representations: [
            {
              __typename: 'Product',
              id: productId
            }
          ]
        }
      }, {
        contextValue: { queryHandler }
      });

      expect(response.body.kind).toBe('single');
      if (response.body.kind === 'single') {
        expect(response.body.singleResult.errors).toBeUndefined();
        expect(response.body.singleResult.data).toBeDefined();
        
        const entities = response.body.singleResult.data!._entities as any[];
        expect(entities).toHaveLength(1);
        expect(entities[0].id).toBe(productId);
        expect(entities[0].name).toBe(productName);
        expect(entities[0].description).toBe(productDescription);
      }
    });

    it('should return null for non-existent product reference', async () => {
      const nonExistentId = uuidv4();

      const query = `
        query GetProductReference($representations: [_Any!]!) {
          _entities(representations: $representations) {
            ... on Product {
              id
              name
              description
            }
          }
        }
      `;

      const response = await server.executeOperation({
        query,
        variables: {
          representations: [
            {
              __typename: 'Product',
              id: nonExistentId
            }
          ]
        }
      }, {
        contextValue: { queryHandler }
      });

      expect(response.body.kind).toBe('single');
      if (response.body.kind === 'single') {
        expect(response.body.singleResult.errors).toBeUndefined();
        expect(response.body.singleResult.data).toBeDefined();
        
        const entities = response.body.singleResult.data!._entities as any[];
        expect(entities).toHaveLength(1);
        expect(entities[0]).toBeNull();
      }
    });
  });

  describe('GraphQL schema validation', () => {
    it('should validate required fields in query', async () => {
      const query = `
        query GetProduct {
          product {
            id
            name
          }
        }
      `;

      const response = await server.executeOperation({
        query
      }, {
        contextValue: { queryHandler }
      });

      expect(response.body.kind).toBe('single');
      if (response.body.kind === 'single') {
        expect(response.body.singleResult.errors).toBeDefined();
        expect(response.body.singleResult.errors!.length).toBeGreaterThan(0);
        expect(response.body.singleResult.errors![0].message).toContain('id');
      }
    });

    it('should handle malformed GraphQL queries', async () => {
      const malformedQuery = `
        query GetProduct($id: ID!) {
          product(id: $id) {
            id
            name
            invalidField
          }
        }
      `;

      const response = await server.executeOperation({
        query: malformedQuery,
        variables: { id: uuidv4() }
      }, {
        contextValue: { queryHandler }
      });

      expect(response.body.kind).toBe('single');
      if (response.body.kind === 'single') {
        expect(response.body.singleResult.errors).toBeDefined();
        expect(response.body.singleResult.errors!.length).toBeGreaterThan(0);
      }
    });
  });
});