#!/bin/bash

# Test script for health and federation endpoints
# This script tests the actual running service endpoints

echo "🔍 Testing Products Query Service Health and Federation Endpoints"
echo "=============================================================="

# Configuration
HOST="localhost"
PORT="4001"
BASE_URL="http://${HOST}:${PORT}"

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to test an endpoint
test_endpoint() {
    local endpoint=$1
    local expected_status=$2
    local description=$3
    
    echo -e "\n${YELLOW}Testing: ${description}${NC}"
    echo "Endpoint: ${BASE_URL}${endpoint}"
    
    response=$(curl -s -w "HTTPSTATUS:%{http_code}" "${BASE_URL}${endpoint}")
    http_code=$(echo $response | tr -d '\n' | sed -e 's/.*HTTPSTATUS://')
    body=$(echo $response | sed -e 's/HTTPSTATUS\:.*//g')
    
    if [ "$http_code" -eq "$expected_status" ]; then
        echo -e "${GREEN}✅ SUCCESS: HTTP $http_code${NC}"
        echo "Response: $body" | jq . 2>/dev/null || echo "Response: $body"
    else
        echo -e "${RED}❌ FAILED: Expected HTTP $expected_status, got HTTP $http_code${NC}"
        echo "Response: $body"
    fi
}

# Check if service is running
echo "Checking if service is running on ${BASE_URL}..."
if ! curl -s --connect-timeout 5 "${BASE_URL}/health" > /dev/null; then
    echo -e "${RED}❌ Service is not running on ${BASE_URL}${NC}"
    echo "Please start the service first:"
    echo "  cd products-query && npm run dev"
    exit 1
fi

echo -e "${GREEN}✅ Service is running${NC}"

# Test health endpoint
test_endpoint "/health" 200 "Health Check Endpoint"

# Test federation service endpoint
test_endpoint "/_service" 200 "GraphQL Federation Service Endpoint"

# Test GraphQL endpoint (should be available)
echo -e "\n${YELLOW}Testing: GraphQL Endpoint Availability${NC}"
echo "Endpoint: ${BASE_URL}/graphql"
response=$(curl -s -w "HTTPSTATUS:%{http_code}" -X POST "${BASE_URL}/graphql" \
    -H "Content-Type: application/json" \
    -d '{"query": "{ __typename }"}')
http_code=$(echo $response | tr -d '\n' | sed -e 's/.*HTTPSTATUS://')

if [ "$http_code" -eq 200 ]; then
    echo -e "${GREEN}✅ SUCCESS: GraphQL endpoint is accessible${NC}"
else
    echo -e "${YELLOW}⚠️  GraphQL endpoint returned HTTP $http_code (may be expected if not fully configured)${NC}"
fi

# Test non-existent endpoint
test_endpoint "/non-existent" 404 "Non-existent Endpoint (should return 404)"

echo -e "\n${GREEN}🎉 Health and Federation Endpoint Testing Complete!${NC}"
echo "=============================================================="