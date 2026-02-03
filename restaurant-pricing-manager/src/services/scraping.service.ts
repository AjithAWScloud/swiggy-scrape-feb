import { db } from "../db";
import { scrapingJobs, competitors, menuImages, menuItems, locations } from "../db/schema";
import { eq } from "drizzle-orm";
import { GoogleMapsScraper } from "../scrapers/googleMaps.scraper";
import { SwiggyScraper } from "../scrapers/swiggy.scraper";
import { menuImageProcessorService } from "./menuImageProcessor.service";
import { join } from "path";

export class ScrapingService {
  private activeJobs = new Map<string, boolean>();
  private cancelledJobs = new Set<string>();

  async startScrapingJob(locationId: string) {
    // Check if there's an active job
    if (this.activeJobs.get(locationId)) {
      // Check the actual status in database
      const jobs = await this.getLocationJobs(locationId);
      const latestJob = jobs[0];
      
      if (latestJob && (latestJob.status === "completed" || latestJob.status === "failed")) {
        // Job is stuck in memory but actually completed/failed, clear it
        this.activeJobs.delete(locationId);
        console.log(`🧹 Cleared stuck job for location ${locationId}`);
      } else {
        throw new Error("Scraping job already running for this location");
      }
    }

    const location = await db.query.locations.findFirst({
      where: eq(locations.id, locationId),
    });

    if (!location) {
      throw new Error("Location not found");
    }

    const [job] = await db
      .insert(scrapingJobs)
      .values({
        locationId,
        status: "pending",
        phase: "initializing",
      })
      .returning();

    this.activeJobs.set(locationId, true);

    this.runScrapingJob(job.id, locationId, location.address).catch((error) => {
      console.error(`Scraping job ${job.id} failed:`, error);
      this.updateJobStatus(job.id, "failed", error.message);
      this.activeJobs.delete(locationId);
    });

    return job;
  }

  private async runScrapingJob(jobId: string, locationId: string, locationAddress: string) {
    try {
      // Check if job was cancelled before starting
      if (this.cancelledJobs.has(jobId)) {
        await this.updateJobStatus(jobId, "failed", "Job cancelled by user");
        this.activeJobs.delete(locationId);
        this.cancelledJobs.delete(jobId);
        return;
      }

      await this.updateJobStatus(jobId, "in_progress", undefined, "Phase 1: Google Maps");

      // Get location with coordinates
      const location = await db.query.locations.findFirst({
        where: eq(locations.id, locationId),
      });

      if (!location) {
        throw new Error("Location not found");
      }

      const googleScraper = new GoogleMapsScraper();
      await googleScraper.init();

      const latitude = location.latitude ? parseFloat(location.latitude) : 0;
      const longitude = location.longitude ? parseFloat(location.longitude) : 0;

      if (!latitude || !longitude) {
        throw new Error("Location coordinates are required for scraping");
      }

      const restaurants = await googleScraper.scrapeRestaurants(latitude, longitude, locationAddress);

      await db
        .update(scrapingJobs)
        .set({ totalRestaurants: restaurants.length })
        .where(eq(scrapingJobs.id, jobId));

      for (let i = 0; i < restaurants.length; i++) {
        // Check for cancellation
        if (this.cancelledJobs.has(jobId)) {
          await googleScraper.close();
          await this.updateJobStatus(jobId, "failed", "Job cancelled by user");
          this.activeJobs.delete(locationId);
          this.cancelledJobs.delete(jobId);
          return;
        }

        const restaurant = restaurants[i];

        console.log(`\n[${i + 1}/${restaurants.length}] Processing: ${restaurant.name}`);

        const [competitor] = await db
          .insert(competitors)
          .values({
            locationId,
            name: restaurant.name,
            address: restaurant.address,
            googleMapsUrl: restaurant.googleMapsUrl,
            latitude: restaurant.latitude?.toString(),
            longitude: restaurant.longitude?.toString(),
            source: "google_maps",
          })
          .returning();

        const menuImageUrls = await googleScraper.scrapeMenuImages(restaurant.googleMapsUrl);

        for (let j = 0; j < menuImageUrls.length; j++) {
          const imageUrl = menuImageUrls[j];
          const imagePath = join(
            process.cwd(),
            "data",
            "menu_images",
            competitor.id,
            `menu_${j + 1}.jpg`
          );

          try {
            await googleScraper.downloadImage(imageUrl, imagePath);

            await db.insert(menuImages).values({
              competitorId: competitor.id,
              imageUrl,
              localPath: imagePath,
              source: "google_maps",
            });
          } catch (error) {
            console.error(`Failed to download image ${j + 1}:`, error);
          }
        }

        // Start parallel OCR processing for this competitor's images in background
        if (menuImageUrls.length > 0) {
          this.processCompetitorImagesInBackground(competitor.id, competitor.name);
        }

        await db
          .update(scrapingJobs)
          .set({ scrapedRestaurants: i + 1, progress: Math.round(((i + 1) / restaurants.length) * 50) })
          .where(eq(scrapingJobs.id, jobId));

        await this.delay(2000, 3000);
      }

      await googleScraper.close();

      // Check for cancellation before Phase 2
      if (this.cancelledJobs.has(jobId)) {
        await this.updateJobStatus(jobId, "failed", "Job cancelled by user");
        this.activeJobs.delete(locationId);
        this.cancelledJobs.delete(jobId);
        return;
      }

      await this.updateJobStatus(jobId, "in_progress", undefined, "Phase 2: Swiggy");

      const swiggyScraper = new SwiggyScraper();
      await swiggyScraper.init();

      const allCompetitors = await db.query.competitors.findMany({
        where: eq(competitors.locationId, locationId),
      });

      for (let i = 0; i < allCompetitors.length; i++) {
        // Check for cancellation
        if (this.cancelledJobs.has(jobId)) {
          await swiggyScraper.close();
          await this.updateJobStatus(jobId, "failed", "Job cancelled by user");
          this.activeJobs.delete(locationId);
          this.cancelledJobs.delete(jobId);
          return;
        }

        const competitor = allCompetitors[i];

        console.log(`\n[${i + 1}/${allCompetitors.length}] Scraping Swiggy: ${competitor.name}`);

        try {
          const swiggyMenuItems = await swiggyScraper.scrapeMenu(
            competitor.name,
            locationAddress
          );

          for (const item of swiggyMenuItems) {
            await db.insert(menuItems).values({
              competitorId: competitor.id,
              dishName: item.dishName,
              price: item.price.toString(),
              source: "swiggy",
            });
          }

          console.log(`✅ Saved ${swiggyMenuItems.length} items from Swiggy`);
        } catch (error) {
          console.error(`Failed to scrape Swiggy for ${competitor.name}:`, error);
        }

        await db
          .update(scrapingJobs)
          .set({ progress: 50 + Math.round(((i + 1) / allCompetitors.length) * 50) })
          .where(eq(scrapingJobs.id, jobId));

        await this.delay(5000, 8000);
      }

      await swiggyScraper.close();

      // Final cancellation check
      if (this.cancelledJobs.has(jobId)) {
        await this.updateJobStatus(jobId, "failed", "Job cancelled by user");
        this.activeJobs.delete(locationId);
        this.cancelledJobs.delete(jobId);
        return;
      }

      // ENSURE 100% PROGRESS BEFORE COMPLETING
      await db
        .update(scrapingJobs)
        .set({ progress: 100 })
        .where(eq(scrapingJobs.id, jobId));

      await this.updateJobStatus(jobId, "completed", undefined, "Completed");

      this.activeJobs.delete(locationId);

      console.log(`\n✅ Scraping job ${jobId} completed successfully`);
    } catch (error) {
      console.error(`Scraping job ${jobId} failed:`, error);
      await this.updateJobStatus(jobId, "failed", (error as Error).message);
      this.activeJobs.delete(locationId);
      throw error;
    }
  }

  private async updateJobStatus(
    jobId: string,
    status: string,
    errorMessage?: string,
    phase?: string
  ) {
    const updates: any = { status };

    if (status === "in_progress" && !errorMessage) {
      updates.startedAt = new Date();
    }

    if (status === "completed" || status === "failed") {
      updates.completedAt = new Date();
    }

    if (errorMessage) {
      updates.errorMessage = errorMessage;
    }

    if (phase) {
      updates.phase = phase;
    }

    await db.update(scrapingJobs).set(updates).where(eq(scrapingJobs.id, jobId));
  }

  private delay(minMs: number, maxMs: number) {
    const ms = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async getJobStatus(jobId: string) {
    return await db.query.scrapingJobs.findFirst({
      where: eq(scrapingJobs.id, jobId),
    });
  }

  async getLocationJobs(locationId: string) {
    return await db.query.scrapingJobs.findMany({
      where: eq(scrapingJobs.locationId, locationId),
      orderBy: (scrapingJobs, { desc }) => [desc(scrapingJobs.createdAt)],
    });
  }

  async cancelScrapingJob(jobId: string) {
    // Check if already cancelled
    if (this.cancelledJobs.has(jobId)) {
      return { success: true, message: "Job already marked for cancellation" };
    }
    
    this.cancelledJobs.add(jobId);
    console.log(`🛑 Cancellation requested for job ${jobId}`);
    
    // Try to update job status immediately if it's not actively running
    try {
      const job = await this.getJobStatus(jobId);
      if (job && job.status === "in_progress") {
        // Mark as failed immediately in database
        await this.updateJobStatus(jobId, "failed", "Job cancelled by user");
      }
    } catch (error) {
      console.error(`Error updating job status during cancellation:`, error);
    }
    
    return { success: true, message: "Cancellation requested" };
  }

  async clearStuckJob(locationId: string) {
    this.activeJobs.delete(locationId);
    console.log(`🧹 Cleared stuck job for location ${locationId}`);
    return { success: true, message: "Stuck job cleared" };
  }

  private processCompetitorImagesInBackground(competitorId: string, competitorName: string) {
    // Run OCR processing in background without blocking scraping
    menuImageProcessorService.processCompetitorImages(competitorId)
      .then((results) => {
        const totalItems = results.reduce((sum, r) => sum + r.itemsExtracted, 0);
        console.log(`\n🎉 Background OCR completed for ${competitorName}: ${totalItems} items extracted`);
      })
      .catch((error) => {
        console.error(`\n❌ Background OCR failed for ${competitorName}:`, error);
      });
  }
}

export const scrapingService = new ScrapingService();
