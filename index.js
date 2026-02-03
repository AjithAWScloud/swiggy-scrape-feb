const fs = require("fs");
const path = require("path");
const { createObjectCsvWriter } = require("csv-writer");
const {
  scrapeGoogleMapsRestaurants,
  scrapeGoogleMapsMenu,
} = require("./scrapers/googleMaps");
const { scrapeSwiggyMenu } = require("./scrapers/swiggy");

function delay(min, max) {
  const ms = Math.floor(Math.random() * (max - min + 1)) + min;
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getTimestamp() {
  return new Date().toISOString();
}

async function main() {
  console.log("=".repeat(80));
  console.log("RESTAURANT & MENU SCRAPER - SRM UNIVERSITY POTHERI, CHENNAI");
  console.log("=".repeat(80));
  console.log("");

  const allResults = [];
  const location = "SRM University Potheri, Chennai";

  console.log("PHASE 1: GOOGLE MAPS - FIND RESTAURANTS & DOWNLOAD MENU IMAGES");
  console.log("-".repeat(80));

  let restaurants = [];
  try {
    restaurants = await scrapeGoogleMapsRestaurants();
    console.log(`✓ Successfully scraped ${restaurants.length} restaurants with menu images\n`);
    
    restaurants.forEach((restaurant) => {
      if (restaurant.menu_image_paths && restaurant.menu_image_paths.length > 0) {
        restaurant.menu_image_paths.forEach((imagePath) => {
          allResults.push({
            Location: location,
            Restaurant_ID: restaurant.restaurant_id,
            Restaurant_Name: restaurant.restaurant_name,
            Dish_Name: "N/A",
            Price: "N/A",
            Source: "Google Maps",
            Scrape_Time: getTimestamp(),
            Menu_Image_Paths: imagePath,
          });
        });
      } else {
        allResults.push({
          Location: location,
          Restaurant_ID: restaurant.restaurant_id,
          Restaurant_Name: restaurant.restaurant_name,
          Dish_Name: "N/A",
          Price: "N/A",
          Source: "Google Maps",
          Scrape_Time: getTimestamp(),
          Menu_Image_Paths: "Not Found",
        });
      }
    });
    
  } catch (error) {
    console.error(`✗ Failed to scrape Google Maps: ${error.message}\n`);
    process.exit(1);
  }

  console.log("PHASE 2: SWIGGY - MENU & PRICING");
  console.log("-".repeat(80));
  console.log("Scraping each restaurant on Swiggy\n");

  for (let i = 0; i < restaurants.length; i++) {
    const restaurant = restaurants[i];
    console.log("");
    console.log("=".repeat(80));
    console.log(
      `RESTAURANT ${i + 1}/${restaurants.length}: ${restaurant.restaurant_name} (${restaurant.restaurant_id})`
    );
    console.log("=".repeat(80));

    console.log("\nSwiggy - Menu & Pricing");
    console.log("-".repeat(40));
    try {
      const swiggyData = await scrapeSwiggyMenu(restaurant.restaurant_name);

      if (swiggyData.found && swiggyData.items.length > 0) {
        swiggyData.items.forEach((item) => {
          allResults.push({
            Location: location,
            Restaurant_ID: restaurant.restaurant_id,
            Restaurant_Name: restaurant.restaurant_name,
            Dish_Name: item.dish_name,
            Price: `₹${item.price}`,
            Source: "Swiggy",
            Scrape_Time: getTimestamp(),
            Menu_Image_Paths: "N/A",
          });
        });
        console.log(`✓ Found ${swiggyData.items.length} menu items`);
      } else {
        allResults.push({
          Location: location,
          Restaurant_ID: restaurant.restaurant_id,
          Restaurant_Name: restaurant.restaurant_name,
          Dish_Name: "Not Found",
          Price: "N/A",
          Source: "Swiggy",
          Scrape_Time: getTimestamp(),
          Menu_Image_Paths: "N/A",
        });
        console.log(`○ Restaurant not found on Swiggy`);
      }
    } catch (error) {
      console.log(`✗ Error: ${error.message}`);
      allResults.push({
        Location: location,
        Restaurant_ID: restaurant.restaurant_id,
        Restaurant_Name: restaurant.restaurant_name,
        Dish_Name: "Error",
        Price: "N/A",
        Source: "Swiggy",
        Scrape_Time: getTimestamp(),
        Menu_Image_Paths: "N/A",
      });
    }

    await delay(3000, 5000);
    console.log(`\n✓ Completed scraping for ${restaurant.restaurant_name}`);
  }

  console.log("");
  console.log("PHASE 3: OUTPUT GENERATION");
  console.log("-".repeat(80));

  const outputDir = path.join(__dirname, "output");
  fs.mkdirSync(outputDir, { recursive: true });

  const timestamp = Date.now();
  const jsonFilePath = path.join(outputDir, `results_${timestamp}.json`);
  fs.writeFileSync(jsonFilePath, JSON.stringify(allResults, null, 2));
  console.log(`✓ JSON saved: ${jsonFilePath}`);

  const csvFilePath = path.join(outputDir, `final_report_${timestamp}.csv`);
  const csvWriter = createObjectCsvWriter({
    path: csvFilePath,
    header: [
      { id: "Location", title: "Location" },
      { id: "Restaurant_ID", title: "Restaurant_ID" },
      { id: "Restaurant_Name", title: "Restaurant_Name" },
      { id: "Dish_Name", title: "Dish_Name" },
      { id: "Price", title: "Price" },
      { id: "Source", title: "Source" },
      { id: "Scrape_Time", title: "Scrape_Time" },
      { id: "Menu_Image_Paths", title: "Menu_Image_Paths" },
    ],
  });

  await csvWriter.writeRecords(allResults);
  console.log(`✓ CSV saved: ${csvFilePath}`);

  console.log("");
  console.log("=".repeat(80));
  console.log(`SCRAPING COMPLETE`);
  console.log(`Total Records: ${allResults.length}`);
  console.log(`Restaurants Scraped: ${restaurants.length}`);
  console.log(`Location: ${location}`);
  console.log("=".repeat(80));
}

main().catch((error) => {
  console.error("\n✗ FATAL ERROR:", error);
  process.exit(1);
});
