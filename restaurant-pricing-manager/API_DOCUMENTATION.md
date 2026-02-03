# Restaurant Pricing Manager - API Documentation

## Base URL
```
http://localhost:3000
```

## Authentication
Most endpoints require JWT authentication. Include the token in the Authorization header:
```
Authorization: Bearer <your_jwt_token>
```

---

## 📍 Public Endpoints

### Health Check
```http
GET /health
```

**Response:**
```json
{
  "status": "healthy",
  "timestamp": "2026-01-12T06:06:00.000Z"
}
```

---

## 🔐 Authentication Endpoints

### 1. Register User
```http
POST /auth/register
Content-Type: application/json
```

**Request Body:**
```json
{
  "username": "john_doe",
  "restaurantName": "John's Pizza House",
  "email": "john@example.com",
  "password": "SecurePassword123"
}
```

**Response (Success):**
```json
{
  "success": true,
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "username": "john_doe",
    "restaurantName": "John's Pizza House",
    "email": "john@example.com",
    "mobile": null
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Response (Error):**
```json
{
  "success": false,
  "error": "User already exists with this email/mobile"
}
```

---

### 2. Login
```http
POST /auth/login
Content-Type: application/json
```

**Request Body:**
```json
{
  "identifier": "john@example.com",
  "password": "SecurePassword123"
}
```

**Response (Success):**
```json
{
  "success": true,
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "username": "john_doe",
    "restaurantName": "John's Pizza House",
    "email": "john@example.com",
    "mobile": null
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

---

### 3. Generate OTP
```http
POST /auth/generate-otp
Content-Type: application/json
```

**Request Body:**
```json
{
  "identifier": "john@example.com",
  "type": "email"
}
```

**Response:**
```json
{
  "success": true,
  "message": "OTP sent successfully"
}
```

---

### 4. Verify OTP
```http
POST /auth/verify-otp
Content-Type: application/json
```

**Request Body:**
```json
{
  "identifier": "john@example.com",
  "otp": "123456"
}
```

**Response:**
```json
{
  "success": true,
  "message": "OTP verified successfully"
}
```

---

### 5. Logout
```http
POST /auth/logout
```

**Response:**
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

---

## 📊 Dashboard Endpoints (Authenticated)

### 1. Add Location (Triggers Scraping)
```http
POST /api/dashboard/locations
Authorization: Bearer <token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "name": "Main Branch",
  "address": "SRM University, Potheri, Chennai",
  "latitude": "12.8230",
  "longitude": "80.0444",
  "isMainBranch": true
}
```

**Response:**
```json
{
  "success": true,
  "location": {
    "id": "location-uuid",
    "userId": "user-uuid",
    "name": "Main Branch",
    "address": "SRM University, Potheri, Chennai",
    "latitude": "12.8230",
    "longitude": "80.0444",
    "isMainBranch": true,
    "createdAt": "2026-01-12T06:06:00.000Z"
  },
  "scrapingJob": {
    "id": "job-uuid",
    "locationId": "location-uuid",
    "status": "pending",
    "phase": "initializing",
    "progress": 0,
    "totalRestaurants": 0,
    "scrapedRestaurants": 0,
    "createdAt": "2026-01-12T06:06:00.000Z"
  }
}
```

---

### 2. Get All Locations
```http
GET /api/dashboard/locations
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "locations": [
    {
      "id": "location-uuid",
      "userId": "user-uuid",
      "name": "Main Branch",
      "address": "SRM University, Potheri, Chennai",
      "latitude": "12.8230",
      "longitude": "80.0444",
      "isMainBranch": true,
      "createdAt": "2026-01-12T06:06:00.000Z"
    }
  ]
}
```

---

### 3. Get Location by ID
```http
GET /api/dashboard/locations/:id
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "location": {
    "id": "location-uuid",
    "userId": "user-uuid",
    "name": "Main Branch",
    "address": "SRM University, Potheri, Chennai",
    "latitude": "12.8230",
    "longitude": "80.0444",
    "isMainBranch": true,
    "createdAt": "2026-01-12T06:06:00.000Z"
  }
}
```

---

### 4. Get Scraping Jobs for Location
```http
GET /api/dashboard/scraping-jobs/:locationId
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "jobs": [
    {
      "id": "job-uuid",
      "locationId": "location-uuid",
      "status": "in_progress",
      "phase": "Phase 2: Swiggy",
      "progress": 75,
      "totalRestaurants": 20,
      "scrapedRestaurants": 15,
      "errorMessage": null,
      "startedAt": "2026-01-12T06:06:00.000Z",
      "completedAt": null,
      "createdAt": "2026-01-12T06:06:00.000Z"
    }
  ]
}
```

**Status Values:**
- `pending` - Job created, not started
- `in_progress` - Currently scraping
- `completed` - Successfully finished
- `failed` - Error occurred

**Phase Values:**
- `initializing` - Setting up
- `Phase 1: Google Maps` - Scraping restaurants from Google Maps
- `Phase 2: Swiggy` - Scraping menu items from Swiggy
- `Completed` - All done

---

### 5. Get Latest Scraping Job Status
```http
GET /api/dashboard/scraping-jobs/:locationId/status
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "job": {
    "id": "job-uuid",
    "locationId": "location-uuid",
    "status": "completed",
    "phase": "Completed",
    "progress": 100,
    "totalRestaurants": 20,
    "scrapedRestaurants": 20,
    "errorMessage": null,
    "startedAt": "2026-01-12T06:06:00.000Z",
    "completedAt": "2026-01-12T06:30:00.000Z",
    "createdAt": "2026-01-12T06:06:00.000Z"
  }
}
```

---

## 🏪 Competitors Endpoints (Authenticated)

### 1. Get Competitors for Location
```http
GET /api/competitors/:locationId
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "competitors": [
    {
      "id": "competitor-uuid",
      "name": "Domino's Pizza",
      "address": "Near SRM University, Potheri",
      "googleMapsUrl": "https://maps.google.com/?cid=123456789",
      "source": "google_maps",
      "menuItemCount": 45,
      "menuImageCount": 3
    },
    {
      "id": "competitor-uuid-2",
      "name": "Pizza Hut",
      "address": "SRM Main Road, Potheri",
      "googleMapsUrl": "https://maps.google.com/?cid=987654321",
      "source": "google_maps",
      "menuItemCount": 38,
      "menuImageCount": 2
    }
  ]
}
```

---

### 2. Get Competitor Menu
```http
GET /api/competitors/:competitorId/menu
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "menu": [
    {
      "id": "menu-item-uuid",
      "competitorId": "competitor-uuid",
      "dishName": "Margherita Pizza",
      "price": "299.00",
      "currency": "INR",
      "source": "swiggy",
      "scrapedAt": "2026-01-12T06:15:00.000Z"
    },
    {
      "id": "menu-item-uuid-2",
      "competitorId": "competitor-uuid",
      "dishName": "Pepperoni Pizza",
      "price": "399.00",
      "currency": "INR",
      "source": "swiggy",
      "scrapedAt": "2026-01-12T06:15:00.000Z"
    }
  ]
}
```

---

## 🍽️ Menu Analysis Endpoints (Authenticated)

### 1. Analyze Dish Price
```http
POST /api/menu/analyze
Authorization: Bearer <token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "dishName": "Margherita Pizza",
  "locationId": "location-uuid"
}
```

**Response (Success):**
```json
{
  "success": true,
  "analysis": {
    "dishName": "Margherita Pizza",
    "optimalPrice": 299,
    "competitorPrices": [
      {
        "restaurantName": "Domino's Pizza",
        "price": 299,
        "source": "swiggy"
      },
      {
        "restaurantName": "Pizza Hut",
        "price": 349,
        "source": "swiggy"
      },
      {
        "restaurantName": "Papa John's",
        "price": 279,
        "source": "swiggy"
      },
      {
        "restaurantName": "La Pinoz Pizza",
        "price": 269,
        "source": "swiggy"
      }
    ],
    "minPrice": 269,
    "maxPrice": 349,
    "averagePrice": 299,
    "totalCompetitors": 4
  }
}
```

**Response (Not Found):**
```json
{
  "success": false,
  "error": "No matching dishes found in competitor data"
}
```

---

### 2. Search Dishes
```http
POST /api/menu/search
Authorization: Bearer <token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "query": "pizza",
  "locationId": "location-uuid",
  "limit": 20
}
```

**Response:**
```json
{
  "success": true,
  "results": [
    {
      "dishName": "Margherita Pizza",
      "price": 299,
      "restaurantName": "Domino's Pizza",
      "source": "swiggy",
      "matchScore": 0.95
    },
    {
      "dishName": "Pepperoni Pizza",
      "price": 399,
      "restaurantName": "Domino's Pizza",
      "source": "swiggy",
      "matchScore": 0.92
    },
    {
      "dishName": "Cheese Pizza",
      "price": 249,
      "restaurantName": "Pizza Hut",
      "source": "swiggy",
      "matchScore": 0.88
    }
  ]
}
```

---

## 🔴 Error Responses

### 400 Bad Request
```json
{
  "success": false,
  "error": "Validation error",
  "details": "Invalid request body"
}
```

### 401 Unauthorized
```json
{
  "success": false,
  "error": "Unauthorized"
}
```

### 500 Internal Server Error
```json
{
  "success": false,
  "error": "Internal server error",
  "message": "Detailed error message"
}
```

---

## 📝 Usage Examples

### Complete Workflow Example

**1. Register and Login:**
```bash
# Register
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "restaurant_owner",
    "restaurantName": "My Restaurant",
    "email": "owner@restaurant.com",
    "password": "SecurePass123"
  }'

# Save the token from response
TOKEN="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**2. Add Location (Starts Scraping):**
```bash
curl -X POST http://localhost:3000/api/dashboard/locations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "name": "Main Branch",
    "address": "SRM University, Potheri, Chennai",
    "isMainBranch": true
  }'

# Save locationId from response
LOCATION_ID="location-uuid-here"
```

**3. Monitor Scraping Progress:**
```bash
# Check every few minutes
curl http://localhost:3000/api/dashboard/scraping-jobs/$LOCATION_ID/status \
  -H "Authorization: Bearer $TOKEN"
```

**4. View Competitors:**
```bash
curl http://localhost:3000/api/competitors/$LOCATION_ID \
  -H "Authorization: Bearer $TOKEN"
```

**5. Analyze Dish Price:**
```bash
curl -X POST http://localhost:3000/api/menu/analyze \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "dishName": "Butter Chicken",
    "locationId": "'$LOCATION_ID'"
  }'
```

---

## 🎯 Best Practices

1. **Store JWT Token Securely** - Use httpOnly cookies or secure storage
2. **Handle Token Expiration** - Tokens expire after 7 days, implement refresh logic
3. **Poll Scraping Status** - Check status every 2-3 minutes, don't spam
4. **Use Fuzzy Search** - Dish names don't need exact matches
5. **Handle Errors Gracefully** - Always check `success` field in responses

---

## 🔄 Scraping Timeline

- **Google Maps Phase:** ~5-10 minutes (20 restaurants)
- **Swiggy Phase:** ~10-15 minutes (20 restaurants)
- **Total Time:** ~15-25 minutes per location

**Note:** Scraping runs in background. Users can continue using the app while it completes.

---

## 📊 Rate Limits

Currently no rate limits implemented. For production:
- Recommended: 100 requests/minute per user
- Scraping: 1 location per hour per user

---

**Last Updated:** January 2026
