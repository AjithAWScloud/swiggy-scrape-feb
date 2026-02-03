# Restaurant Pricing Manager - Complete Setup Guide

## 📋 Table of Contents
1. [System Requirements](#system-requirements)
2. [Installation Steps](#installation-steps)
3. [Database Setup](#database-setup)
4. [Configuration](#configuration)
5. [Running the Application](#running-the-application)
6. [Testing the API](#testing-the-api)
7. [Common Issues](#common-issues)

---

## System Requirements

### Required Software
- **Bun.js** v1.0.0 or higher
- **PostgreSQL** v14 or higher
- **Node.js** v18+ (for Playwright)
- **Git** (for cloning)

### Operating System
- macOS (recommended)
- Linux
- Windows (with WSL2)

### Hardware
- Minimum 4GB RAM
- 2GB free disk space
- Stable internet connection

---

## Installation Steps

### Step 1: Install Bun
```bash
# macOS/Linux
curl -fsSL https://bun.sh/install | bash

# Verify installation
bun --version
```

### Step 2: Install PostgreSQL

**macOS (using Homebrew):**
```bash
brew install postgresql@14
brew services start postgresql@14
```

**Ubuntu/Debian:**
```bash
sudo apt update
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql
```

**Windows:**
Download from [postgresql.org](https://www.postgresql.org/download/windows/)

### Step 3: Clone Project
```bash
cd /Users/ajithsivaganesh/Documents/Scrape\ Swiggy/
cd restaurant-pricing-manager
```

### Step 4: Install Dependencies
```bash
bun install
```

### Step 5: Install Playwright Browsers
```bash
bunx playwright install chromium
```

---

## Database Setup

### Step 1: Create Database
```bash
# Using psql
psql -U postgres

# Inside psql
CREATE DATABASE restaurant_pricing;
CREATE USER restaurant_user WITH PASSWORD 'secure_password';
GRANT ALL PRIVILEGES ON DATABASE restaurant_pricing TO restaurant_user;
\q
```

### Step 2: Configure Environment
```bash
cp .env.example .env
```

Edit `.env`:
```env
DATABASE_URL=postgresql://restaurant_user:secure_password@localhost:5432/restaurant_pricing
JWT_SECRET=change-this-to-a-random-32-character-string
PORT=3000
```

### Step 3: Generate and Run Migrations
```bash
# Generate migration files
bun run db:generate

# Apply migrations to database
bun run db:migrate
```

### Step 4: Verify Database
```bash
# Open Drizzle Studio (optional)
bun run db:studio
```

Visit: `https://local.drizzle.studio`

---

## Configuration

### Environment Variables

**Required:**
```env
DATABASE_URL=postgresql://user:password@localhost:5432/restaurant_pricing
JWT_SECRET=your-super-secret-jwt-key-minimum-32-characters
PORT=3000
```

**Optional (for OTP/IAM):**
```env
JETIT_CLIENT_ID=your-jetit-client-id
JETIT_CLIENT_SECRET=your-jetit-client-secret
JETIT_REDIRECT_URI=http://localhost:3000/auth/callback

GMAIL_CLIENT_ID=your-gmail-oauth-client-id
GMAIL_CLIENT_SECRET=your-gmail-oauth-secret

SMS_API_KEY=your-sms-provider-api-key
SMS_API_URL=https://api.smsprovider.com/send
```

### Scraper Configuration

**For Development (Visual Debugging):**
- Set `headless: false` in scraper files
- Increase timeouts if network is slow

**For Production:**
- Set `headless: true`
- Optimize delays and timeouts

---

## Running the Application

### Development Mode (Hot Reload)
```bash
bun run dev
```

### Production Mode
```bash
bun run start
```

### Expected Output
```
============================================================
🚀 Restaurant Pricing Manager API
============================================================
📡 Server running at: http://localhost:3000
🏥 Health check: http://localhost:3000/health
📚 API Base: http://localhost:3000/api
============================================================

✅ Server started successfully
```

---

## Testing the API

### 1. Health Check
```bash
curl http://localhost:3000/health
```

**Expected Response:**
```json
{
  "status": "healthy",
  "timestamp": "2026-01-12T06:06:00.000Z"
}
```

### 2. Register User
```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "test_user",
    "restaurantName": "Test Restaurant",
    "email": "test@example.com",
    "password": "SecurePass123"
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "user": {
    "id": "uuid-here",
    "username": "test_user",
    "restaurantName": "Test Restaurant",
    "email": "test@example.com"
  },
  "token": "jwt-token-here"
}
```

### 3. Login
```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "identifier": "test@example.com",
    "password": "SecurePass123"
  }'
```

### 4. Add Location (Triggers Scraping)
```bash
curl -X POST http://localhost:3000/api/dashboard/locations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "name": "Main Branch",
    "address": "SRM University, Potheri, Chennai",
    "isMainBranch": true
  }'
```

**This will automatically start background scraping!**

### 5. Check Scraping Status
```bash
curl http://localhost:3000/api/dashboard/scraping-jobs/LOCATION_ID/status \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### 6. Analyze Dish Price
```bash
curl -X POST http://localhost:3000/api/menu/analyze \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "dishName": "Margherita Pizza",
    "locationId": "LOCATION_ID"
  }'
```

---

## Common Issues

### Issue 1: "Cannot connect to database"
**Solution:**
```bash
# Check if PostgreSQL is running
pg_isready

# Start PostgreSQL
brew services start postgresql@14  # macOS
sudo systemctl start postgresql    # Linux

# Verify connection
psql -U postgres -d restaurant_pricing
```

### Issue 2: "Playwright browser not found"
**Solution:**
```bash
bunx playwright install chromium
```

### Issue 3: "Port 3000 already in use"
**Solution:**
```bash
# Find process using port 3000
lsof -i :3000

# Kill the process
kill -9 <PID>

# Or change PORT in .env
PORT=3001
```

### Issue 4: "JWT token invalid"
**Solution:**
- Ensure JWT_SECRET is set in `.env`
- Token expires after 7 days - login again
- Clear cookies and retry

### Issue 5: "Scraping fails immediately"
**Solution:**
```bash
# Check Playwright installation
bunx playwright install --with-deps chromium

# Set headless: false to debug visually
# Edit src/scrapers/googleMaps.scraper.ts
# Change: headless: false

# Increase timeouts in scraper files
# timeout: 60000  (60 seconds)
```

### Issue 6: "Migration fails"
**Solution:**
```bash
# Reset migrations
rm -rf drizzle/

# Regenerate
bun run db:generate

# Apply
bun run db:migrate
```

### Issue 7: "No competitors found"
**Possible Causes:**
- Scraping job still running (check status)
- Google Maps selectors changed (update scraper)
- Network issues during scraping
- Location not specific enough

**Solution:**
```bash
# Check job status
curl http://localhost:3000/api/dashboard/scraping-jobs/LOCATION_ID/status

# Wait for job to complete (15-25 minutes)
# Check logs in terminal for errors
```

---

## Development Tips

### View Database
```bash
bun run db:studio
```

### Watch Logs
```bash
# Development mode shows all logs
bun run dev
```

### Reset Database
```bash
# Drop and recreate
psql -U postgres
DROP DATABASE restaurant_pricing;
CREATE DATABASE restaurant_pricing;
\q

# Re-run migrations
bun run db:migrate
```

### Test Scrapers Independently
```typescript
// Create test file: test-scraper.ts
import { GoogleMapsScraper } from './src/scrapers/googleMaps.scraper';

const scraper = new GoogleMapsScraper();
await scraper.init();
const restaurants = await scraper.scrapeRestaurants('SRM University, Potheri, Chennai');
console.log(restaurants);
await scraper.close();
```

Run:
```bash
bun run test-scraper.ts
```

---

## Next Steps

1. ✅ Complete setup and verify API works
2. ✅ Test registration and login
3. ✅ Add a location and wait for scraping
4. ✅ Check competitors tab
5. ✅ Test menu price analysis
6. 🎨 Build frontend UI (React/Next.js)
7. 🚀 Deploy to production

---

## Production Deployment Checklist

- [ ] Set `headless: true` in all scrapers
- [ ] Use strong JWT_SECRET (32+ characters)
- [ ] Enable HTTPS
- [ ] Set up rate limiting
- [ ] Configure CORS properly
- [ ] Use environment-specific configs
- [ ] Set up monitoring and logging
- [ ] Configure database backups
- [ ] Optimize scraping schedules
- [ ] Add error alerting

---

**For additional help, refer to the main README.md**
