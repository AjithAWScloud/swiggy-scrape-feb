# Restaurant Pricing Manager

A production-ready full-stack application for analyzing competitor menu prices using live scraped data from Google Maps and Swiggy. Built with Bun, Elysia, Drizzle ORM, PostgreSQL, and Playwright.

## 🎯 Overview

This application helps restaurant owners optimize their menu pricing by:
- **Automatically scraping** competitor restaurant data from Google Maps
- **Downloading menu images** and extracting dishes/prices using OCR (parallel processing)
- **Extracting menu items and prices** from Swiggy
- **Analyzing competitor pricing** using fuzzy matching algorithms
- **Suggesting optimal prices** based on market averages

## 🏗️ Architecture

### Tech Stack
- **Runtime:** Bun.js
- **Framework:** Elysia
- **Database:** PostgreSQL
- **ORM:** Drizzle ORM
- **Scraping:** Playwright (Chromium)
- **OCR:** Tesseract.js (with Google Cloud Vision API support)
- **Image Processing:** Sharp
- **Authentication:** JWT + JetIT/IAM
- **Fuzzy Matching:** Fuse.js

### Project Structure
```
restaurant-pricing-manager/
├── src/
│   ├── db/
│   │   ├── schema.ts          # Database schema definitions
│   │   └── index.ts           # Database connection
│   ├── scrapers/
│   │   ├── googleMaps.scraper.ts  # Google Maps scraper
│   │   └── swiggy.scraper.ts      # Swiggy scraper
│   ├── services/
│   │   ├── auth.service.ts                    # Authentication logic
│   │   ├── scraping.service.ts                # Background scraping jobs
│   │   ├── pricing.service.ts                 # Price analysis logic
│   │   ├── imagePreprocessing.service.ts      # Image enhancement for OCR
│   │   ├── duplicateDetection.service.ts      # Duplicate image detection
│   │   ├── ocr.service.ts                     # OCR text extraction
│   │   ├── textExtraction.service.ts          # Menu item parsing
│   │   └── menuImageProcessor.service.ts      # OCR orchestrator
│   ├── routes/
│   │   ├── auth.routes.ts         # Auth endpoints
│   │   ├── dashboard.routes.ts    # Dashboard endpoints
│   │   ├── competitors.routes.ts  # Competitor endpoints
│   │   └── menu.routes.ts         # Menu analysis endpoints
│   ├── middleware/
│   │   └── auth.middleware.ts     # JWT authentication
│   └── index.ts                   # Main server file
├── drizzle/                       # Database migrations
├── data/                          # Downloaded menu images
├── package.json
├── drizzle.config.ts
└── .env
```

## 📋 Database Schema

### Tables
1. **users** - User accounts and restaurant information
2. **locations** - Restaurant locations (main + branches)
3. **scraping_jobs** - Background scraping job tracking
4. **competitors** - Scraped competitor restaurants
5. **menu_images** - Downloaded menu images from Google Maps
6. **menu_items** - Scraped menu items with prices
7. **otp_verifications** - OTP verification for registration

## 🚀 Setup Instructions

### Prerequisites
- Bun.js (latest version)
- PostgreSQL (v14+)
- Node.js (for Playwright installation)

### 1. Install Bun
```bash
curl -fsSL https://bun.sh/install | bash
```

### 2. Clone and Install Dependencies
```bash
cd restaurant-pricing-manager
bun install
```

### 3. Install Playwright Browsers
```bash
bunx playwright install chromium
```

### 4. Setup PostgreSQL Database
```bash
# Create database
createdb restaurant_pricing

# Or using psql
psql -U postgres
CREATE DATABASE restaurant_pricing;
```

### 5. Configure Environment Variables
```bash
cp .env.example .env
```

Edit `.env`:
```env
DATABASE_URL=postgresql://user:password@localhost:5432/restaurant_pricing
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
PORT=3000

# JetIT/IAM Configuration
JETIT_CLIENT_ID=your-jetit-client-id
JETIT_CLIENT_SECRET=your-jetit-client-secret
JETIT_REDIRECT_URI=http://localhost:3000/auth/callback
```

### 6. Run Database Migrations
```bash
bun run db:generate
bun run db:migrate
```

### 7. Start the Server
```bash
# Development mode (with hot reload)
bun run dev

# Production mode
bun run start
```

Server will start at: `http://localhost:3000`

## 📡 API Endpoints

### Authentication

#### Register User
```http
POST /auth/register
Content-Type: application/json

{
  "username": "john_doe",
  "restaurantName": "John's Pizza",
  "email": "john@example.com",
  "password": "securePassword123"
}
```

#### Login
```http
POST /auth/login
Content-Type: application/json

{
  "identifier": "john@example.com",
  "password": "securePassword123"
}
```

#### Generate OTP
```http
POST /auth/generate-otp
Content-Type: application/json

{
  "identifier": "john@example.com",
  "type": "email"
}
```

#### Verify OTP
```http
POST /auth/verify-otp
Content-Type: application/json

{
  "identifier": "john@example.com",
  "otp": "123456"
}
```

### Dashboard (Requires Authentication)

#### Add Location (Triggers Scraping)
```http
POST /api/dashboard/locations
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Main Branch",
  "address": "SRM University, Potheri, Chennai",
  "latitude": "12.8230",
  "longitude": "80.0444",
  "isMainBranch": true
}
```

#### Get All Locations
```http
GET /api/dashboard/locations
Authorization: Bearer <token>
```

#### Get Scraping Job Status
```http
GET /api/dashboard/scraping-jobs/:locationId/status
Authorization: Bearer <token>
```

### Competitors

#### Get Competitors for Location
```http
GET /api/competitors/:locationId
Authorization: Bearer <token>
```

#### Get Competitor Menu
```http
GET /api/competitors/:competitorId/menu
Authorization: Bearer <token>
```

### Menu Analysis

#### Analyze Dish Price
```http
POST /api/menu/analyze
Authorization: Bearer <token>
Content-Type: application/json

{
  "dishName": "Margherita Pizza",
  "locationId": "uuid-here"
}
```

**Response:**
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
      }
    ],
    "minPrice": 249,
    "maxPrice": 399,
    "averagePrice": 299,
    "totalCompetitors": 5
  }
}
```

#### Search Dishes
```http
POST /api/menu/search
Authorization: Bearer <token>
Content-Type: application/json

{
  "query": "pizza",
  "locationId": "uuid-here",
  "limit": 20
}
```

## 🔄 User Flow

### 1. Registration & Login
- User registers with username, restaurant name, and email/mobile
- OTP verification via JetIT/IAM
- JWT token issued for authenticated requests

### 2. Dashboard Access
- User views dashboard
- Profile menu shows username and restaurant name

### 3. Location Selection (MANDATORY)
- User selects location using map autocomplete
- Can add multiple branch locations
- **Scraping starts automatically** in background

### 4. Background Scraping Process

**Phase 1: Google Maps (Top 10 Restaurants within 5km)**
- Searches "Restaurants in [location]"
- Extracts restaurant names, addresses, URLs
- Downloads menu images (up to 3 per restaurant)
- Saves to database and local storage
- **🆕 OCR Processing (Parallel)**: After each restaurant's images are downloaded, OCR extraction starts in background without blocking scraping

**Phase 2: Swiggy (Menu & Pricing)**
- For each scraped restaurant:
  - Opens Swiggy search
  - Searches restaurant name
  - Extracts all menu items and prices
  - Stores in database

**🆕 OCR Processing (Background)**
- Runs in parallel with scraping
- Detects and skips duplicate images
- Extracts menu items and prices using Tesseract.js
- Calculates confidence scores
- Flags low-confidence items for review
- Results appear in database as processing completes

### 5. Competitors Tab
- View list of scraped competitors
- Click to view full menu with prices
- Data sourced from Google Maps + Swiggy

### 6. Menu Search & Price Analysis
- Search for any dish name
- Fuzzy matching finds similar dishes
- System calculates:
  - **Optimal Price** = Mean of competitor prices
  - Min/Max prices
  - List of competitors offering the dish

## 🎨 Frontend Integration

This is a **backend API**. For frontend integration:

### Example: React/Next.js
```typescript
// Login
const response = await fetch('http://localhost:3000/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    identifier: 'user@example.com',
    password: 'password123'
  })
});

const { token } = await response.json();

// Analyze dish price
const analysis = await fetch('http://localhost:3000/api/menu/analyze', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  },
  body: JSON.stringify({
    dishName: 'Butter Chicken',
    locationId: 'location-uuid'
  })
});
```

## 🔧 Configuration

### Scraping Settings
Edit `src/scrapers/googleMaps.scraper.ts` and `src/scrapers/swiggy.scraper.ts`:
- `headless: false` → Set to `true` for production
- Adjust timeouts and delays as needed

### Database Management
```bash
# View database in Drizzle Studio
bun run db:studio

# Generate new migration
bun run db:generate

# Apply migrations
bun run db:migrate
```

## 🐛 Troubleshooting

### Scraping Fails
- Check if Playwright browsers are installed: `bunx playwright install chromium`
- Increase timeouts in scraper files
- Set `headless: false` to debug visually

### Database Connection Error
- Verify PostgreSQL is running: `pg_isready`
- Check DATABASE_URL in `.env`
- Ensure database exists: `psql -l`

### Authentication Issues
- Verify JWT_SECRET is set in `.env`
- Check token expiration (default: 7 days)
- Clear cookies and re-login

## 🔒 Security Notes

### Production Deployment
1. **Set `headless: true`** in scrapers
2. **Use strong JWT_SECRET** (minimum 32 characters)
3. **Enable HTTPS** for all endpoints
4. **Rate limit** API endpoints
5. **Sanitize** all user inputs
6. **Use environment variables** for all secrets

### Authentication
- Passwords hashed with bcrypt (10 rounds)
- JWT tokens stored in httpOnly cookies
- OTP expires after 10 minutes

## 📊 Performance

### Scraping Time Estimates
- **Google Maps (20 restaurants):** ~5-10 minutes
- **Swiggy (20 restaurants):** ~10-15 minutes
- **Total:** ~15-25 minutes per location

### Optimization Tips
- Run scraping during off-peak hours
- Implement caching for frequently accessed data
- Use database indexes on frequently queried columns

## 🚨 Important Constraints

### What This Application Does
✅ Real web scraping with Playwright  
✅ Live competitor data extraction  
✅ Actual price analysis from scraped data  
✅ Background job processing  
✅ JWT authentication  

### What This Application Does NOT Do
❌ No mock data  
❌ No fake APIs  
❌ No placeholder prices  
❌ No alternative services  

**If scraping fails, the system returns real errors - it does not fabricate results.**

## 📝 License

ISC

## 👨‍💻 Support

For issues or questions:
1. Check troubleshooting section
2. Review API endpoint documentation
3. Inspect scraping logs in console
4. Check database schema in Drizzle Studio

---

**Built with Bun, Elysia, Drizzle ORM, PostgreSQL, and Playwright**

**Last Updated:** January 2026
