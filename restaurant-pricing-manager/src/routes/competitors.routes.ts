import { Elysia, t } from "elysia";
import { db } from "../db";
import { competitors, menuItems, menuImages, locations } from "../db/schema";
import { eq, sql } from "drizzle-orm";

export const competitorsRoutes = new Elysia({ prefix: "/competitors" })
  .get("/location/:locationId", async ({ params }) => {
    try {
      // Get the location details
      const location = await db.query.locations.findFirst({
        where: eq(locations.id, params.locationId),
      });

      if (!location) {
        return {
          success: false,
          error: "Location not found",
        };
      }

      const lat = location.latitude ? parseFloat(location.latitude as string) : null;
      const lon = location.longitude ? parseFloat(location.longitude as string) : null;

      let allCompetitors;

      if (lat && lon) {
        // CENTRALIZED SEARCH - Find all competitors within 5km radius
        allCompetitors = await db.query.competitors.findMany({
          where: sql`
            (6371 * acos(
              cos(radians(${lat})) * 
              cos(radians(CAST(${competitors.latitude} AS DECIMAL))) * 
              cos(radians(CAST(${competitors.longitude} AS DECIMAL)) - radians(${lon})) + 
              sin(radians(${lat})) * 
              sin(radians(CAST(${competitors.latitude} AS DECIMAL)))
            )) <= 5
          `,
        });
      } else {
        // Fallback: only show competitors for this location
        allCompetitors = await db.query.competitors.findMany({
          where: eq(competitors.locationId, params.locationId),
        });
      }

      // Get menu item and image counts
      const competitorsWithCounts = await Promise.all(
        allCompetitors.map(async (competitor) => {
          const menuItemCount = await db
            .select({ count: sql<number>`count(*)` })
            .from(menuItems)
            .where(eq(menuItems.competitorId, competitor.id));

          const menuImageCount = await db
            .select({ count: sql<number>`count(*)` })
            .from(menuImages)
            .where(eq(menuImages.competitorId, competitor.id));

          return {
            ...competitor,
            menuItemCount: Number(menuItemCount[0]?.count || 0),
            menuImageCount: Number(menuImageCount[0]?.count || 0),
          };
        })
      );

      return {
        success: true,
        competitors: competitorsWithCounts,
      };
    } catch (error) {
      return {
        success: false,
        error: (error as Error).message,
      };
    }
  })
  .get("/:competitorId/menu", async ({ params }) => {
    try {
      const menu = await db.query.menuItems.findMany({
        where: eq(menuItems.competitorId, params.competitorId),
      });

      return {
        success: true,
        menuItems: menu,
      };
    } catch (error) {
      return {
        success: false,
        error: (error as Error).message,
      };
    }
  });
