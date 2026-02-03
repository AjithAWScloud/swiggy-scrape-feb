const { chromium } = require("playwright");

class SwiggyScraper {
  constructor(options = {}) {
    this.headless = options.headless ?? false;
    this.slowMo = options.slowMo ?? 50;
    this.timeout = options.timeout ?? 30000;
    this.maxScrollAttempts = options.maxScrollAttempts ?? 30;
    this.scrollDelay = options.scrollDelay ?? 1500;
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async scrapeRestaurantMenu(restaurantName, location) {
    if (!restaurantName || !location) {
      throw new Error("Restaurant name and location are required");
    }

    const browser = await chromium.launch({
      headless: this.headless,
      slowMo: this.slowMo,
      args: ["--disable-blink-features=AutomationControlled"],
    });

    const context = await browser.newContext({
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      viewport: { width: 1440, height: 900 },
    });

    const page = await context.newPage();

    try {
      console.log("🚀 Starting Swiggy scraper...");

      // 1️⃣ Open Swiggy
      await page.goto("https://www.swiggy.com/search", {
        waitUntil: "domcontentloaded",
        timeout: this.timeout,
      });
      await this.delay(3000);

      // 2️⃣ Set location
      await this.setLocation(page, location);

      // 3️⃣ Search restaurant
      await this.searchRestaurant(page, restaurantName);

      // 4️⃣ Click restaurant result and wait for menu
      await this.openRestaurantPage(page, restaurantName);

      // 5️⃣ Expand all sections
      await this.expandAllMenuSections(page);

      // 6️⃣ Scroll to load all items
      await this.scrollToLoadAllItems(page);

      // 7️⃣ Extract menu items
      const menuItems = await this.extractMenuItems(page);

      console.log(`✅ Successfully scraped ${menuItems.length} dishes`);

      await browser.close();

      return {
        success: true,
        restaurant: restaurantName,
        location: location,
        itemCount: menuItems.length,
        items: menuItems,
        scrapedAt: new Date().toISOString(),
      };
    } catch (error) {
      console.error("❌ Scraping failed:", error.message);
      await page.screenshot({ path: "error-screenshot.png" }).catch(() => {});
      await browser.close();

      return {
        success: false,
        error: error.message,
        restaurant: restaurantName,
        location: location,
        items: [],
      };
    }
  }

  async setLocation(page, location) {
    console.log(`📍 Setting location: ${location}`);

    try {
      const locationInput = await page.waitForSelector(
        'input[placeholder*="Search for area"], input[placeholder*="location"]',
        { timeout: 15000 }
      );

      await locationInput.click();
      await this.delay(500);
      await locationInput.fill(location);
      await this.delay(2000);
      await page.keyboard.press("ArrowDown");
      await this.delay(500);
      await page.keyboard.press("Enter");
      await this.delay(4000);

      console.log("✓ Location set successfully");
    } catch (e) {
      console.log("⚠ Unable to set location (maybe already set)");
    }
  }

  async searchRestaurant(page, restaurantName) {
    console.log(`🔎 Searching for restaurant: ${restaurantName}`);

    const searchInput = await page.waitForSelector(
      'input[placeholder*="Search"], input[type="text"]',
      { timeout: 15000 }
    );

    await searchInput.click();
    await this.delay(500);
    await searchInput.fill(restaurantName);
    await this.delay(3000);
    await page.keyboard.press("Enter");
    await this.delay(4000);

    console.log("✓ Search executed");
  }

  async openRestaurantPage(page, restaurantName) {
    console.log("🏪 Clicking restaurant result...");

    // Wait for restaurant search results to appear
    await page.waitForSelector('a[href*="/restaurants/"]', { timeout: 15000 });

    const clicked = await page.evaluate(name => {
      const links = Array.from(document.querySelectorAll('a[href*="/restaurants/"]'));
      const restaurantLink = links.find(l => {
        const text = l.innerText || l.textContent || "";
        return text.toLowerCase().includes(name.toLowerCase());
      });
      if (restaurantLink) {
        restaurantLink.click();
        return true;
      }
      return false;
    }, restaurantName);

    if (!clicked) {
      throw new Error(`Restaurant "${restaurantName}" not found in search results`);
    }

    // Wait for the menu container to appear (restaurant page loaded)
    await page.waitForSelector('div[class*="menu"]', { timeout: 15000 });
    await this.delay(4000);

    console.log("✓ Restaurant page opened");
  }

  async expandAllMenuSections(page) {
    console.log("📂 Expanding all menu sections...");
    // Wait for viewer to open and images to load
    await this.delay(5000);

    // Extract high-quality image URLs from the viewer
    const carouselUrls = await page.evaluate(() => {
      const urls = [];
      const carouselImages = document.querySelectorAll('img.carousel-image');
      carouselImages.forEach(img => {
        urls.push(img.src);
      });
      return urls;
    });

    const viewerImages = await page.evaluate((carouselUrls) => {
      const urls = [];
      const allImages = document.querySelectorAll('img');
      
      // Extract unique image identifiers from carousel URLs
      const carouselIds = carouselUrls.map(url => {
        const match = url.match(/\/([A-Za-z0-9_-]{20,})/);
        return match ? match[1] : null;
      }).filter(Boolean);
      
      allImages.forEach(img => {
        if (
          img.src &&
          img.src.includes('googleusercontent') &&
          img.naturalWidth > 500 &&
          img.naturalHeight > 500 &&
          !img.src.includes('=s0') &&
          !img.src.includes('icon') &&
          !img.src.includes('logo')
        ) {
          let url = img.src;
          
          // Check if this image matches any carousel image by ID
          const hasMatchingId = carouselIds.some(id => url.includes(id));
          
          if (hasMatchingId) {
            // Remove size parameters to get highest quality
            url = url.replace(/=w\d+-h\d+-p-k-no.*$/, '');
            url = url.replace(/=w\d+.*$/, '');
            url = url.replace(/=h\d+.*$/, '');
            url = url.replace(/=s\d+.*$/, '');
            
            if (!urls.includes(url)) {
              urls.push(url);
            }
          }
        }
      });
      
      return urls;
    }, carouselUrls);

    console.log(`    Extracted ${viewerImages.length} high-quality images from viewer`);

    // Close viewer
    await page.keyboard.press('Escape');
    await this.delay(2000);

    // Return viewer images if found, otherwise return carousel URLs
    return viewerImages.length > 0 ? viewerImages : carouselUrls;
  }

  async scrollToLoadAllItems(page) {
    console.log("📜 Scrolling to load all menu items...");
    let prevHeight = 0;
    let stableCount = 0;
    let scrolls = 0;

    while (scrolls < this.maxScrollAttempts) {
      const currHeight = await page.evaluate(() => document.body.scrollHeight);
      if (currHeight === prevHeight) {
        stableCount++;
        if (stableCount >= 3) break;
      } else {
        stableCount = 0;
      }
      await page.evaluate(() => window.scrollBy(0, window.innerHeight));
      await this.delay(this.scrollDelay);
      prevHeight = currHeight;
      scrolls++;
    }

    await page.evaluate(() => window.scrollTo(0, 0));
    await this.delay(1000);
    console.log(`✓ Scrolling completed (${scrolls} scrolls)`);
  }

  async extractMenuItems(page) {
    console.log("🍽️ Extracting menu items...");

    const items = await page.evaluate(() => {
      const menuItems = [];
      const seen = new Set();

      const containers = document.querySelectorAll('div[class*="item-card"], div[class*="MenuItem"], div[class*="ItemCard"]');

      containers.forEach(container => {
        const dishEl = container.querySelector('h3, [class*="itemName"], [data-testid*="name"]');
        const priceEl = container.querySelector('span:has-text("₹"), [data-testid*="price"], [class*="price"]');

        if (dishEl && priceEl) {
          const dishName = dishEl.innerText.trim();
          const priceMatch = priceEl.innerText.match(/\d+/);
          if (dishName && priceMatch) {
            const price = parseInt(priceMatch[0]);
            const key = `${dishName.toLowerCase()}_${price}`;
            if (!seen.has(key)) {
              seen.add(key);
              menuItems.push({ dish_name: dishName, price });
            }
          }
        }
      });

      return menuItems;
    });

    return items;
  }
}

async function scrapeSwiggyMenu(restaurantName, location, options = {}) {
  const scraper = new SwiggyScraper(options);
  return await scraper.scrapeRestaurantMenu(restaurantName, location);
}

module.exports = { SwiggyScraper, scrapeSwiggyMenu };
