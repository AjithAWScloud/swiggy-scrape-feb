import { Elysia, t } from "elysia";
import { db } from "../db";
import { locations } from "../db/schema";
import { eq } from "drizzle-orm";
import { scrapingService } from "../services/scraping.service";

export const dashboardRoutes = new Elysia({ prefix: "/dashboard" })
  .post(
    "/locations",
    async ({ body, user }) => {
      try {
        const [location] = await db
          .insert(locations)
          .values({
            userId: user.userId,
            name: body.name,
            address: body.address,
            latitude: body.latitude,
            longitude: body.longitude,
            isMainBranch: body.isMainBranch || false,
          })
          .returning();

        const job = await scrapingService.startScrapingJob(location.id);

        return {
          success: true,
          location,
          scrapingJob: job,
        };
      } catch (error) {
        return {
          success: false,
          error: (error as Error).message,
        };
      }
    },
    {
      body: t.Object({
        name: t.String(),
        address: t.String(),
        latitude: t.Optional(t.String()),
        longitude: t.Optional(t.String()),
        isMainBranch: t.Optional(t.Boolean()),
      }),
    }
  )
  .get("/locations", async ({ user }) => {
    try {
      const userLocations = await db.query.locations.findMany({
        where: eq(locations.userId, user.userId),
        orderBy: (locations, { desc }) => [desc(locations.createdAt)],
      });

      return {
        success: true,
        locations: userLocations,
      };
    } catch (error) {
      return {
        success: false,
        error: (error as Error).message,
      };
    }
  })
  .get("/locations/:id", async ({ params, user }) => {
    try {
      const location = await db.query.locations.findFirst({
        where: (locations, { and, eq }) =>
          and(eq(locations.id, params.id), eq(locations.userId, user.userId)),
      });

      if (!location) {
        return {
          success: false,
          error: "Location not found",
        };
      }

      return {
        success: true,
        location,
      };
    } catch (error) {
      return {
        success: false,
        error: (error as Error).message,
      };
    }
  })
  .get("/scraping-jobs/:locationId", async ({ params }) => {
    try {
      const jobs = await scrapingService.getLocationJobs(params.locationId);

      return {
        success: true,
        jobs,
      };
    } catch (error) {
      return {
        success: false,
        error: (error as Error).message,
      };
    }
  })
  .get("/scraping-jobs/:locationId/status", async ({ params }) => {
    try {
      const jobs = await scrapingService.getLocationJobs(params.locationId);
      const latestJob = jobs[0];

      return {
        success: true,
        job: latestJob || null,
      };
    } catch (error) {
      return {
        success: false,
        error: (error as Error).message,
      };
    }
  })
  .post("/scraping-jobs/start/:locationId", async ({ params }) => {
    try {
      const job = await scrapingService.startScrapingJob(params.locationId);

      return {
        success: true,
        job,
      };
    } catch (error) {
      return {
        success: false,
        error: (error as Error).message,
      };
    }
  })
  .post("/scraping-jobs/cancel/:jobId", async ({ params }) => {
    try {
      const result = await scrapingService.cancelScrapingJob(params.jobId);

      return {
        success: true,
        message: result.message,
      };
    } catch (error) {
      return {
        success: false,
        error: (error as Error).message,
      };
    }
  });
