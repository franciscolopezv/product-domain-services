import { ApolloServer } from '@apollo/server';
import { DatabaseConnection } from '../../src/database/connection';
import { QueryHandler } from '../../src/query/query-handler';
import { schema } from '../../src/graphql/schema';
import { v4 as uuidv4 } from 'uuid';

describe('GraphQL End-to-End Integration Tests', () => {
  let db: DatabaseConnection;
  let queryHandler: QueryHandler;
  let apolloServer: ApolloServer;

  beforeAll(async () => {
    // Set test environment
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = process.env.TEST_READ_DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/products_read_db';

    // Initialize database connection
    db = new DatabaseConnection();
    await db.connect();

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

    queryHandler = new QueryHandler(db);

    // Initialize Apollo Server
    apolloServer = new ApolloServer({
      schema,
    });
    await apolloServer.start();
  });

  afterAll(async () => {
    if (apolloServer) {
      await apolloServer.stop();
    }
    if (db) {
      await db.disconnect();
    }
  });

  beforeEach(async () => {
    // Clean up database before each test
    await db.query('DELETE FROM products_projection WHERE 1=1');
  });

  describe('GraphQL query flow', () => {
    it('should handle complete flow from database to GraphQL query', async () => {
      const productId = uuidv4();
      const productName = 'E2E Test Product';
      const productDescription = 'End-to-end test description';

      // Step 1: Insert data directly into read database (simulating projection)
      await db.query(
        `INSERT INTO products_projection (id, name, description, created_at, last_updated)
         VALUES ($1, $2, $3, NOW(), NOW())`,
        [productId, productName, productDescription]
      );

      // Step 2: Query via GraphQL and verify response
      const query = `
        query GetProduct($id: ID!) {
          product(id: $id) {
            id
            name
            description
          }
        }
      `;

      const response = await apolloServer.executeOperation({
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

    it('should handle multiple products', async () => {
      const products = [
        { id: uuidv4(), name: 'Product 1', description: 'Description 1' },
        { id: uuidv4(), name: 'Product 2', description: 'Description 2' },
        { id: uuidv4(), name: 'Product 3', description: null } // No description
      ];

      // Insert all products
      for (const product of products) {
        await db.query(
          `INSERT INTO products_projection (id, name, description, created_at, last_updated)
           VALUES ($1, $2, $3, NOW(), NOW())`,
          [product.id, product.name, product.description]
        );
      }

      // Verify all products can be queried
      for (const product of products) {
        const query = `
          query GetProduct($id: ID!) {
            product(id: $id) {
              id
              name
              description
            }
          }
        `;

        const response = await apolloServer.executeOperation({
          query,
          variables: { id: product.id }
        }, {
          contextValue: { queryHandler }
        });

        expect(response.body.kind).toBe('single');
        if (response.body.kind === 'single') {
          expect(response.body.singleResult.errors).toBeUndefined();
          
          const retrievedProduct = response.body.singleResult.data!.product as any;
          expect(retrievedProduct.id).toBe(product.id);
          expect(retrievedProduct.name).toBe(product.name);
          
          if (product.description) {
            expect(retrievedProduct.description).toBe(product.description);
          } else {
            expect(retrievedProduct.description).toBeNull();
          }
        }
      }
    });

  });

  describe('Error scenarios', () => {
    it('should handle query for non-existent product', async () => {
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

      const response = await apolloServer.executeOperation({
        query,
        variables: { id: nonExistentId }
      }, {
        contextValue: { queryHandler }
      });

      expect(response.body.kind).toBe('single');
      if (response.body.kind === 'single') {
        expect(response.body.singleResult.errors).toBeUndefined();
        expect(response.body.singleResult.data!.product).toBeNull();
      }
    });

    it('should handle federation reference resolution', async () => {
      const productId = uuidv4();
      const productName = 'Federation Test Product';

      // Insert test data
      await db.query(
        `INSERT INTO products_projection (id, name, description, created_at, last_updated)
         VALUES ($1, $2, $3, NOW(), NOW())`,
        [productId, productName, 'Federation test']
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

      const response = await apolloServer.executeOperation({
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
      }
    });
  });
});