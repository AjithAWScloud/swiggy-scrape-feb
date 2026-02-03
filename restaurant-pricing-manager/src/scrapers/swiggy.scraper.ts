import { chromium, Browser, Page } from "playwright";

export interface SwiggyMenuItem {
  dishName: string;
  price: number;
}

export class SwiggyScraper {
  private browser: Browser | null = null;
  private page: Page | null = null;

  async init() {
    this.browser = await chromium.launch({
      headless: true,
      args: [
        "--disable-blink-features=AutomationControlled",
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
      ],
    });

    const context = await this.browser.newContext({
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      viewport: { width: 1440, height: 900 },
      bypassCSP: true,
      ignoreHTTPSErrors: true,
    });

    await context.route('**/*', (route) => {
      const resourceType = route.request().resourceType();
      if (['image', 'font', 'media'].includes(resourceType)) {
        route.abort();
      } else {
        route.continue();
      }
    });

    this.page = await context.newPage();
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
    }
  }

  private delay(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async scrapeMenu(restaurantName: string, location: string): Promise<SwiggyMenuItem[]> {
    if (!this.page) throw new Error("Scraper not initialized");

    console.log(`🔍 Searching Swiggy for: ${restaurantName}`);

    await this.page.goto("https://www.swiggy.com/search", {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });

    await this.delay(3000);

    await this.setLocation(location);
    await this.searchRestaurant(restaurantName);
    await this.openRestaurantPage(restaurantName);
    await this.expandAllMenuSections();
    await this.scrollToLoadAllItems();

    const menuItems = await this.extractMenuItems();

    console.log(`✅ Scraped ${menuItems.length} items from Swiggy`);
    return menuItems;
  }

  private async setLocation(location: string) {
    if (!this.page) return;

    console.log(`📍 Setting location: ${location}`);

    try {
      const locationInput = await this.page.waitForSelector(
        'input[placeholder*="Search for area"], input[placeholder*="location"]',
        { timeout: 15000 }
      );

      await locationInput.click();
      await this.delay(500);
      await locationInput.fill(location);
      await this.delay(2000);
      await this.page.keyboard.press("ArrowDown");
      await this.delay(500);
      await this.page.keyboard.press("Enter");
      await this.delay(4000);

      console.log("✓ Location set");
    } catch (e) {
      console.log("⚠️ Location already set or not needed");
    }
  }

  private async searchRestaurant(restaurantName: string) {
    if (!this.page) return;

    console.log(`🔎 Searching: ${restaurantName}`);

    const searchInput = await this.page.waitForSelector(
      'input[placeholder*="Search"], input[type="text"]',
      { timeout: 15000 }
    );

    await searchInput.click();
    await this.delay(500);
    await searchInput.fill(restaurantName);
    await this.delay(3000);
    await this.page.keyboard.press("Enter");
    await this.delay(4000);

    console.log("✓ Search executed");
  }

  private async openRestaurantPage(restaurantName: string) {
    if (!this.page) return;

    console.log("🏪 Opening restaurant page...");

    await this.page.waitForSelector('a[href*="/restaurants/"]', { timeout: 15000 });

    const clicked = await this.page.evaluate((name) => {
      const links = Array.from(document.querySelectorAll('a[href*="/restaurants/"]'));
      const restaurantLink = links.find((l) => {
        const text = l.innerText || l.textContent || "";
        return text.toLowerCase().includes(name.toLowerCase());
      });
      if (restaurantLink) {
        (restaurantLink as HTMLElement).click();
        return true;
      }
      return false;
    }, restaurantName);

    if (!clicked) {
      throw new Error(`Restaurant "${restaurantName}" not found on Swiggy`);
    }

    await this.page.waitForSelector('div[class*="menu"]', { timeout: 15000 });
    await this.delay(4000);

    console.log("✓ Restaurant page opened");
  }

  private async expandAllMenuSections() {
    if (!this.page) return;

    console.log("📂 Expanding menu sections...");

    for (let i = 0; i < 5; i++) {
      const expanded = await this.page.evaluate(() => {
        let count = 0;
        const buttons = Array.from(document.querySelectorAll("button"));
        buttons.forEach((btn) => {
          const text = (btn.innerText || "").toLowerCase();
          if (
            text.includes("view more") ||
            text.includes("see more") ||
            text.includes("show more")
          ) {
            try {
              btn.click();
              count++;
            } catch (e) {}
          }
        });
        return count;
      });
      if (expanded === 0) break;
      await this.delay(1500);
    }
  }

  private async scrollToLoadAllItems() {
    if (!this.page) return;

    console.log("📜 Scrolling to load all items...");

    let prevHeight = 0;
    let stableCount = 0;
    let scrolls = 0;

    while (scrolls < 30) {
      const currHeight = await this.page.evaluate(() => document.body.scrollHeight);
      if (currHeight === prevHeight) {
        stableCount++;
        if (stableCount >= 3) break;
      } else {
        stableCount = 0;
      }
      await this.page.evaluate(() => window.scrollBy(0, window.innerHeight));
      await this.delay(1500);
      prevHeight = currHeight;
      scrolls++;
    }

    await this.page.evaluate(() => window.scrollTo(0, 0));
    await this.delay(1000);
  }

  private async extractMenuItems(): Promise<SwiggyMenuItem[]> {
    if (!this.page) return [];

    console.log("🍽️ Extracting menu items...");

    const items = await this.page.evaluate(() => {
      const menuItems: SwiggyMenuItem[] = [];
      const seen = new Set<string>();

      const containers = document.querySelectorAll(
        'div[class*="item-card"], div[class*="MenuItem"], div[class*="ItemCard"]'
      );

      containers.forEach((container) => {
        const dishEl = container.querySelector(
          'h3, [class*="itemName"], [data-testid*="name"]'
        );
        const priceEl = container.querySelector(
          'span:has-text("₹"), [data-testid*="price"], [class*="price"]'
        );

        if (dishEl && priceEl) {
          const dishName = dishEl.textContent?.trim() || "";
          const priceText = priceEl.textContent || "";
          const priceMatch = priceText.match(/\d+/);

          if (dishName && priceMatch) {
            const price = parseInt(priceMatch[0]);
            const key = `${dishName.toLowerCase()}_${price}`;
            if (!seen.has(key)) {
              seen.add(key);
              menuItems.push({ dishName, price });
            }
          }
        }
      });

      return menuItems;
    });

    return items;
  }
}
