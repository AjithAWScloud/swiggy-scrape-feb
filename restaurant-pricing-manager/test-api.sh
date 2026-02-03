#!/bin/bash

echo "================================"
echo "Restaurant Pricing Manager - API Test Script"
echo "================================"
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Base URL
BASE_URL="http://localhost:3000"

echo -e "${BLUE}Test 1: Health Check${NC}"
curl -s $BASE_URL/health | jq '.'
echo ""

echo -e "${BLUE}Test 2: Register User${NC}"
REGISTER_RESPONSE=$(curl -s -X POST $BASE_URL/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "test_restaurant",
    "restaurantName": "Test Restaurant",
    "email": "test'$(date +%s)'@restaurant.com",
    "password": "SecurePass123"
  }')

echo $REGISTER_RESPONSE | jq '.'

# Extract token
TOKEN=$(echo $REGISTER_RESPONSE | jq -r '.token')
USER_ID=$(echo $REGISTER_RESPONSE | jq -r '.user.id')

if [ "$TOKEN" != "null" ] && [ "$TOKEN" != "" ]; then
  echo -e "${GREEN}✓ Registration successful${NC}"
  echo "Token: $TOKEN"
  echo "User ID: $USER_ID"
else
  echo -e "${RED}✗ Registration failed${NC}"
  exit 1
fi
echo ""

echo -e "${BLUE}Test 3: Login${NC}"
LOGIN_RESPONSE=$(curl -s -X POST $BASE_URL/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "identifier": "test'$(date +%s)'@restaurant.com",
    "password": "SecurePass123"
  }')
echo $LOGIN_RESPONSE | jq '.'
echo ""

echo -e "${BLUE}Test 4: Add Location (This will trigger scraping)${NC}"
LOCATION_RESPONSE=$(curl -s -X POST $BASE_URL/api/dashboard/locations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "name": "Main Branch",
    "address": "SRM University, Potheri, Chennai",
    "isMainBranch": true
  }')

echo $LOCATION_RESPONSE | jq '.'

LOCATION_ID=$(echo $LOCATION_RESPONSE | jq -r '.location.id // empty')

if [ ! -z "$LOCATION_ID" ]; then
  echo -e "${GREEN}✓ Location added successfully${NC}"
  echo "Location ID: $LOCATION_ID"
else
  echo -e "${RED}✗ Failed to add location${NC}"
  echo "Response: $LOCATION_RESPONSE"
fi
echo ""

if [ ! -z "$LOCATION_ID" ]; then
  echo -e "${BLUE}Test 5: Check Scraping Status${NC}"
  curl -s $BASE_URL/api/dashboard/scraping-jobs/$LOCATION_ID/status \
    -H "Authorization: Bearer $TOKEN" | jq '.'
  echo ""

  echo -e "${BLUE}Test 6: Get Competitors (after scraping completes)${NC}"
  curl -s $BASE_URL/api/competitors/location/$LOCATION_ID \
    -H "Authorization: Bearer $TOKEN" | jq '.'
  echo ""
fi

echo "================================"
echo "API Test Complete"
echo "================================"
echo ""
echo "Save your token for future requests:"
echo "export TOKEN=\"$TOKEN\""
echo ""
echo "Example commands:"
echo "  curl $BASE_URL/api/dashboard/locations -H \"Authorization: Bearer \$TOKEN\""
echo "  curl $BASE_URL/api/competitors/location/LOCATION_ID -H \"Authorization: Bearer \$TOKEN\""
