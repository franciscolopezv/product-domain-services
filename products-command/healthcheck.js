const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');

// Load the protobuf
const packageDefinition = protoLoader.loadSync('../products.proto', {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true
});

const productsProto = grpc.loadPackageDefinition(packageDefinition).products;

// Create client
const client = new productsProto.ProductsCommandService(
  'localhost:50051',
  grpc.credentials.createInsecure()
);

// Simple health check - just verify the server is responding
const deadline = new Date();
deadline.setSeconds(deadline.getSeconds() + 3);

client.waitForReady(deadline, (error) => {
  if (error) {
    console.log('Health check failed:', error.message);
    process.exit(1);
  } else {
    console.log('Health check passed');
    process.exit(0);
  }
});