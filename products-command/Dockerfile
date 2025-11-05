FROM node:18-alpine

# Install wget for health checks
RUN apk add --no-cache wget

# Set working directory
WORKDIR /app

# Copy proto file from root
COPY products.proto ./products.proto

# Copy package files first for better caching
COPY products-command/package*.json ./

# Install all dependencies (including dev dependencies for building)
RUN npm ci

# Copy source code
COPY products-command/src ./src
COPY products-command/tsconfig.json ./

# Generate protobuf files
RUN npm run proto:generate:docker

# Verify generated files exist
RUN ls -la src/generated/

# Build the application
RUN npm run build

# Manually copy generated files to dist (since TypeScript doesn't copy .js files)
RUN mkdir -p dist/generated
RUN cp src/generated/*.js dist/generated/
RUN cp src/generated/*.d.ts dist/generated/

# Verify built files exist
RUN ls -la dist/
RUN ls -la dist/generated/

# Remove dev dependencies
RUN npm ci --only=production && npm cache clean --force

# Create non-root user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nodejs -u 1001

# Change ownership of the app directory
RUN chown -R nodejs:nodejs /app
USER nodejs

# Expose ports
EXPOSE 50051 8080

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:8080/health || exit 1

# Start the application
CMD ["npm", "start"]