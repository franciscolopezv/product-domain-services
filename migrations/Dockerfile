FROM postgres:15-alpine

# Install additional tools
RUN apk add --no-cache bash curl

# Copy migration files
COPY *.sql /migrations/
COPY run-migrations.sh /usr/local/bin/run-migrations.sh

# Make script executable
RUN chmod +x /usr/local/bin/run-migrations.sh

# Set working directory
WORKDIR /migrations

# Set entrypoint to our script
ENTRYPOINT ["/usr/local/bin/run-migrations.sh"]

# Default command argument
CMD ["migrate"]