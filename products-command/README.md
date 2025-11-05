# Products Command Service

This service implements the gRPC server for product creation operations in the CQRS architecture.

## Generated Protocol Buffer Types

The TypeScript types are generated from `../products.proto` using the following command:

```bash
npm run proto:generate
```

### Generated Files

- `src/generated/products_pb.js` - JavaScript Protocol Buffer classes
- `src/generated/products_pb.d.ts` - TypeScript definitions for Protocol Buffer messages
- `src/generated/products_grpc_pb.js` - JavaScript gRPC service definitions
- `src/generated/products_grpc_pb.d.ts` - TypeScript definitions for gRPC services

### Usage

```typescript
import { CreateProductCommand, CreateProductResponse } from './generated/products_pb';
import { ProductsCommandServiceService } from './generated/products_grpc_pb';

// Use the generated types in your gRPC server implementation
```

## Database Schema

The service uses the `products_catalog` table in the write database. The schema is defined in:

- `../migrations/001_create_products_catalog.sql`

## Development

```bash
# Install dependencies
npm install

# Generate Protocol Buffer types
npm run proto:generate

# Build TypeScript
npm run build

# Run in development mode
npm run dev

# Start production server
npm start
```