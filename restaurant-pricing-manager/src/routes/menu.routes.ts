import { Elysia, t } from "elysia";
import { pricingService } from "../services/pricing.service";

export const menuRoutes = new Elysia({ prefix: "/menu" })
  .post(
    "/analyze",
    async ({ body }) => {
      try {
        const analysis = await pricingService.analyzeDishPrice(
          body.dishName,
          body.locationId
        );

        if (!analysis) {
          return {
            success: false,
            error: "No matching dishes found in competitor data",
          };
        }

        return {
          success: true,
          analysis,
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
        dishName: t.String(),
        locationId: t.String(),
      }),
    }
  )
  .post(
    "/search",
    async ({ body }) => {
      try {
        const results = await pricingService.searchDishes(
          body.query,
          body.locationId,
          body.limit || 20
        );

        return {
          success: true,
          results,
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
        query: t.String(),
        locationId: t.String(),
        limit: t.Optional(t.Number()),
      }),
    }
  );
