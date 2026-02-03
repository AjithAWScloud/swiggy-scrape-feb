# Restaurant & Menu Scraper - SRM University Potheri

A comprehensive web scraper built with Node.js and Playwright to extract restaurant information and menu data from Google Maps, Swiggy, and Zomato for the SRM University Potheri area in Chennai.

## 🎯 Project Overview

This scraper automates the collection of:
- **Restaurant details** (name, address, Google Maps URL)
- **Menu images** from Google Maps
- **Dish names and prices** from Swiggy and Zomato
- **Structured data export** in JSON and CSV formats

## 📋 Features

### Phase 1: Google Maps (Data Foundation)
- Searches for "Restaurants in SRM UNIVERSITY potheri, chennai"
- Extracts **top 10 restaurants** with:
  - Restaurant name
  - Google Maps URL
  - Address
  - Auto-generated Restaurant ID (format: `RES_SRM_01`, `RES_SRM_02`, etc.)

### Phase 2: Google Maps Menu Images
- Navigates to each restaurant's Google Maps page
- Clicks Photos tab and filters for Menu images
- Downloads **first 3 menu images** per restaurant
- Saves to: `./data/[restaurant_id]/google_menu/`
- Uses Referer header to avoid 403 Forbidden errors

### Phase 3: Swiggy (Pricing & Menu)
- Searches each restaurant on Swiggy
- Sets location to "SRM University, Potheri, Chennai"
- Extracts:
  - Dish names
  - Prices
- Handles "Not Found" cases gracefully

### Phase 4: Zomato (Pricing & Menu)
- Searches each restaurant on Zomato Chennai
- Sets location to "SRM University, Potheri, Chennai"
- Extracts:
  - Dish names
  - Prices
  - Menu images (if available)
- Handles "Not Found" cases gracefully

### Phase 5: Output Generation
- **JSON**: Complete structured data (`results_[timestamp].json`)
- **CSV**: Final report with columns:
  - Location
  - Restaurant_ID
  - Restaurant_Name
  - Dish_Name
  - Price
  - Source
  - Scrape_Time
  - Menu_Image_Paths

## 🚀 Installation

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn

### Setup

1. **Install dependencies:**
```bash
npm install
```

2. **Install Playwright browsers:**
```bash
npx playwright install chromium
```

## 📦 Dependencies

- **playwright** (^1.57.0) - Browser automation
- **playwright-stealth** (^0.0.1) - Stealth mode to avoid detection
- **csv-writer** (^1.6.0) - CSV file generation

## 🎮 Usage

Run the scraper:
```bash
npm start
```

Or directly:
```bash
node index.js
```

## 📁 Project Structure

```
Scrape 50/
├── index.js                 # Main orchestrator
├── package.json             # Dependencies
├── scrapers/
│   ├── googleMaps.js       # Google Maps scraper
│   ├── swiggy.js           # Swiggy scraper
│   └── zomato.js           # Zomato scraper
├── data/                   # Downloaded menu images
│   └── RES_SRM_XX/
│       └── google_menu/
│           ├── menu_1.jpg
│           ├── menu_2.jpg
│           └── menu_3.jpg
└── output/                 # Generated reports
    ├── results_[timestamp].json
    └── final_report_[timestamp].csv
```

## 🔧 Technical Details

### Throttling & Delays
- **Between Google Maps restaurants**: 2-3 seconds
- **Between Swiggy/Zomato searches**: 5-8 seconds (randomized)
- **Page load waits**: 15 seconds timeout with `networkidle`

### Selectors (2026 Reference)

#### Swiggy
- Search: `input[placeholder*="Search"]`
- Dish Name: `h3[class*="itemNameText"]`
- Price: `span[class*="price"]`

#### Zomato
- Search: `input[placeholder*="Restaurant"]`
- Dish Name: `h4.sc-1hp8d8a-0` or `h4`
- Price: `span.sc-17hyc2s-1` or `span[class*="price"]`

#### Google Maps
- Results List: `div[role="feed"]`
- Restaurant Card: `div[role="article"]`
- Photos Tab: `button[aria-label*="Photo"]`
- Menu Filter: `div.m6QErb:has-text('Menu')`

### Error Handling
- Continues scraping even if a restaurant is not found
- Logs "Not Found" entries in CSV
- Implements try-catch blocks for all network operations
- Uses `page.waitForSelector({ timeout: 15000 })` for Indian network latency

### Image Download
- Sets `Referer: https://www.google.com/` header
- Creates directory structure automatically
- Handles download failures gracefully
- Saves as `.jpg` format

## 📊 Output Format

### CSV Columns
| Column | Description | Example |
|--------|-------------|---------|
| Location | Search location | SRM University Potheri, Chennai |
| Restaurant_ID | Auto-generated ID | RES_SRM_01 |
| Restaurant_Name | Name of restaurant | Domino's Pizza |
| Dish_Name | Menu item name | Margherita Pizza |
| Price | Item price | ₹299 |
| Source | Data source | Google Maps / Swiggy / Zomato |
| Scrape_Time | ISO timestamp | 2026-01-07T13:26:00.000Z |
| Menu_Image_Paths | Local file path or URL | ./data/RES_SRM_01/google_menu/menu_1.jpg |

### JSON Structure
```json
[
  {
    "Location": "SRM University Potheri, Chennai",
    "Restaurant_ID": "RES_SRM_01",
    "Restaurant_Name": "Restaurant Name",
    "Dish_Name": "Dish Name",
    "Price": "₹299",
    "Source": "Swiggy",
    "Scrape_Time": "2026-01-07T13:26:00.000Z",
    "Menu_Image_Paths": "N/A"
  }
]
```

## ⚠️ Important Notes

1. **Headless Mode**: Currently set to `headless: false` for debugging. Change to `true` in production.

2. **Rate Limiting**: The scraper includes delays to avoid being blocked. Adjust if needed.

3. **Selectors**: Website structures change frequently. Update selectors in scraper files if needed.

4. **Network Latency**: Configured for Indian network conditions with 15-second timeouts.

5. **Legal Compliance**: Ensure you have permission to scrape these websites. Review their Terms of Service.

## 🐛 Troubleshooting

### "Element not found" errors
- Websites may have updated their structure
- Check and update selectors in scraper files
- Increase timeout values if network is slow

### "Restaurant not found" on Swiggy/Zomato
- Restaurant may not be listed on that platform
- Try adjusting search terms
- Check if location is set correctly

### Image download fails (403 Forbidden)
- Referer header is already implemented
- Some images may be protected
- Check image URL validity

### Browser doesn't close
- Use Ctrl+C to force stop
- Check for hanging promises in code

## 📝 License

ISC

## 👨‍💻 Author

Built for SRM University Potheri restaurant data collection.

---

**Last Updated**: January 2026
