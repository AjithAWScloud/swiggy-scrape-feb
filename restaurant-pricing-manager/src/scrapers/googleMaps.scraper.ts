import { chromium, Browser, Page } from "playwright";
import { writeFile, mkdir } from "fs/promises";
import { join } from "path";

export interface GoogleMapsRestaurant {
  name: string;
  address: string;
  googleMapsUrl: string;
  latitude?: number;
  longitude?: number;
  menuImageUrls: string[];
}

export class GoogleMapsScraper {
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

  async scrapeRestaurants(latitude: number, longitude: number, locationName: string): Promise<GoogleMapsRestaurant[]> {
    if (!this.page) throw new Error("Scraper not initialized");

    console.log(`🔍 Searching Google Maps near coordinates: ${latitude}, ${longitude}`);

    // Search using coordinates for more accurate results
    const searchUrl = `https://www.google.com/maps/search/Restaurants/@${latitude},${longitude},15z`;
    
    await this.page.goto(searchUrl, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });

    await this.delay(4000);

    await this.scrollResultsList();

    const restaurants = await this.page.evaluate(({ centerLat, centerLon }: { centerLat: number; centerLon: number }) => {
      const results: any[] = [];
      const cards = document.querySelectorAll('div[role="article"]');

      // Helper function to calculate distance between two coordinates (Haversine formula)
      function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
        const R = 6371; // Earth's radius in km
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = 
          Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
          Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
      }

      for (const card of Array.from(cards)) {
        try {
          const nameEl = card.querySelector('div.fontHeadlineSmall');
          const addressEl = card.querySelector('div.fontBodyMedium');
          const linkEl = card.querySelector('a[href*="maps"]');

          if (nameEl && linkEl) {
            const name = nameEl.textContent?.trim() || "";
            const address = addressEl?.textContent?.trim() || "";
            const href = (linkEl as HTMLAnchorElement).href;

            // Extract coordinates from URL if available
            let lat = centerLat;
            let lon = centerLon;
            let distance = 0;

            const coordMatch = href.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
            if (coordMatch) {
              lat = parseFloat(coordMatch[1]);
              lon = parseFloat(coordMatch[2]);
              distance = calculateDistance(centerLat, centerLon, lat, lon);
            }

            if (name && href) {
              results.push({
                name,
                address,
                googleMapsUrl: href,
                latitude: lat,
                longitude: lon,
                distance,
                menuImageUrls: [],
              });
            }
          }
        } catch (e) {
          console.error("Error parsing restaurant card:", e);
        }
      }

      return results;
    }, { centerLat: latitude, centerLon: longitude }) as Array<{
      name: string;
      address: string;
      googleMapsUrl: string;
      latitude: number;
      longitude: number;
      distance: number;
      menuImageUrls: string[];
    }>;

    // Filter restaurants within 5km and sort by distance
    const nearbyRestaurants = restaurants
      .filter((r) => r.distance <= 5)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 10); // Take only top 10

    console.log(`✅ Found ${nearbyRestaurants.length} restaurants within 5km (filtered from ${restaurants.length} total)`);
    
    nearbyRestaurants.forEach((r: any, i: number) => {
      console.log(`   ${i + 1}. ${r.name} - ${r.distance.toFixed(2)}km`);
    });

    return nearbyRestaurants;
  }

  private async scrollResultsList() {
    if (!this.page) return;

    console.log("📜 Scrolling results list...");

    const scrollContainer = await this.page.waitForSelector('div[role="feed"]', {
      timeout: 10000,
    });

    if (!scrollContainer) return;

    for (let i = 0; i < 5; i++) {
      await this.page.evaluate(() => {
        const feed = document.querySelector('div[role="feed"]');
        if (feed) {
          feed.scrollTop = feed.scrollHeight;
        }
      });
      await this.delay(2000);
    }
  }

  async scrapeMenuImages(restaurantUrl: string): Promise<string[]> {
    if (!this.page) throw new Error("Scraper not initialized");

    console.log(`📸 Scraping menu images from: ${restaurantUrl}`);

    await this.page.goto(restaurantUrl, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });

    await this.delay(3000);

    try {
      // Look for the Menu tab in the restaurant profile (near Overview tab)
      const menuTab = await this.page.waitForSelector(
        'button[role="tab"]:has-text("Menu"), button.hh2c6:has-text("Menu"), div[role="tab"]:has-text("Menu")',
        { timeout: 10000 }
      ).catch(() => null);

      if (menuTab) {
        console.log('📋 Found Menu tab, clicking...');
        await menuTab.click();
        await this.delay(4000);

        // Scroll down to load more menu images
        for (let i = 0; i < 3; i++) {
          await this.page.evaluate(() => window.scrollBy(0, 500));
          await this.delay(1000);
        }

        // Extract menu images from the Menu tab content
        const imageUrls = await this.page.evaluate(() => {
          const urls: string[] = [];
          
          // Look for images in the menu section
          const menuSection = document.querySelector('[role="tabpanel"]') || document.body;
          const images = menuSection.querySelectorAll('img[src*="googleusercontent"]');

          for (const img of Array.from(images)) {
            const src = (img as HTMLImageElement).src;
            if (
              src &&
              !src.includes('icon') &&
              !src.includes('logo') &&
              !src.includes('avatar') &&
              !src.includes('profile') &&
              src.includes('googleusercontent')
            ) {
              // Get high-resolution version
              const cleanUrl = src.split('=')[0] + '=w1000';
              if (!urls.includes(cleanUrl)) {
                urls.push(cleanUrl);
              }
            }
          }

          return urls;
        });

        console.log(`✅ Found ${imageUrls.length} menu images from Menu tab`);
        return imageUrls;
      } else {
        console.log('⚠️ Menu tab not found, trying alternative method...');
        
        // Fallback: scroll down the main page to find menu images
        for (let i = 0; i < 5; i++) {
          await this.page.evaluate(() => window.scrollBy(0, 500));
          await this.delay(1000);
        }

        const imageUrls = await this.page.evaluate(() => {
          const urls: string[] = [];
          const images = document.querySelectorAll('img[src*="googleusercontent"]');

          for (const img of Array.from(images)) {
            const src = (img as HTMLImageElement).src;
            const alt = (img as HTMLImageElement).alt?.toLowerCase() || '';
            
            // Look for images that might be menu items
            if (
              src &&
              !src.includes('icon') &&
              !src.includes('logo') &&
              (alt.includes('menu') || alt.includes('food') || alt.includes('dish'))
            ) {
              const cleanUrl = src.split('=')[0] + '=w1000';
              if (!urls.includes(cleanUrl) && urls.length < 10) {
                urls.push(cleanUrl);
              }
            }
          }

          return urls;
        });

        console.log(`✅ Found ${imageUrls.length} menu images (fallback method)`);
        return imageUrls;
      }
    } catch (error) {
      console.log(`⚠️ No menu images found: ${error}`);
      return [];
    }
  }

  async downloadImage(url: string, savePath: string): Promise<void> {
    if (!this.page) throw new Error("Scraper not initialized");

    try {
      const response = await this.page.context().request.get(url, {
        headers: {
          Referer: "https://www.google.com/",
        },
      });

      if (response.ok()) {
        const buffer = await response.body();
        await mkdir(join(savePath, ".."), { recursive: true });
        await writeFile(savePath, buffer);
        console.log(`✅ Downloaded: ${savePath}`);
      } else {
        throw new Error(`HTTP ${response.status()}`);
      }
    } catch (error) {
      console.error(`❌ Failed to download image: ${error}`);
      throw error;
    }
  }
}
