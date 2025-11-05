// TypeScript interfaces for Products Command Service
// Generated from products.proto

export interface CreateProductRequest {
  name: string;
  description: string;
}

export interface CreateProductResult {
  productId: string;
  status: string;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}

// Re-export generated types for convenience
export { CreateProductCommand, CreateProductResponse } from '../generated/products_pb';
export { ProductsCommandServiceService, IProductsCommandServiceServer } from '../generated/products_grpc_pb';