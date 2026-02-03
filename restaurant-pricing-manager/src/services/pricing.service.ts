import { db } from "../db";
import { menuItems, competitors } from "../db/schema";
import { eq, and, sql } from "drizzle-orm";
import Fuse from "fuse.js";

export interface PriceAnalysis {
  dishName: string;
  optimalPrice: number;
  competitorPrices: Array<{
    restaurantName: string;
    price: number;
    source: string;
  }>;
  minPrice: number;
  maxPrice: number;
  averagePrice: number;
  totalCompetitors: number;
}

export class PricingService {
  async analyzeDishPrice(dishName: string, locationId: string): Promise<PriceAnalysis | null> {
    const allMenuItems = await db
      .select({
        id: menuItems.id,
        dishName: menuItems.dishName,
        price: menuItems.price,
        source: menuItems.source,
        competitorId: menuItems.competitorId,
        restaurantName: competitors.name,
      })
      .from(menuItems)
      .innerJoin(competitors, eq(menuItems.competitorId, competitors.id))
      .where(eq(competitors.locationId, locationId));

    if (allMenuItems.length === 0) {
      return null;
    }

    const fuse = new Fuse(allMenuItems, {
      keys: ["dishName"],
      threshold: 0.4,
      includeScore: true,
    });

    const searchResults = fuse.search(dishName);

    if (searchResults.length === 0) {
      return null;
    }

    const matchedItems = searchResults.map((result) => result.item);

    const prices = matchedItems.map((item) => parseFloat(item.price));
    const sum = prices.reduce((acc, price) => acc + price, 0);
    const averagePrice = sum / prices.length;
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);

    const competitorPrices = matchedItems.map((item) => ({
      restaurantName: item.restaurantName,
      price: parseFloat(item.price),
      source: item.source,
    }));

    return {
      dishName: matchedItems[0].dishName,
      optimalPrice: Math.round(averagePrice),
      competitorPrices,
      minPrice,
      maxPrice,
      averagePrice,
      totalCompetitors: matchedItems.length,
    };
  }

  async searchDishes(query: string, locationId: string, limit: number = 20) {
    const allMenuItems = await db
      .select({
        dishName: menuItems.dishName,
        price: menuItems.price,
        restaurantName: competitors.name,
        source: menuItems.source,
      })
      .from(menuItems)
      .innerJoin(competitors, eq(menuItems.competitorId, competitors.id))
      .where(eq(competitors.locationId, locationId));

    const fuse = new Fuse(allMenuItems, {
      keys: ["dishName"],
      threshold: 0.3,
      includeScore: true,
    });

    const searchResults = fuse.search(query, { limit });

    return searchResults.map((result) => ({
      dishName: result.item.dishName,
      price: parseFloat(result.item.price),
      restaurantName: result.item.restaurantName,
      source: result.item.source,
      matchScore: result.score,
    }));
  }

  async getCompetitorMenu(competitorId: string) {
    return await db.query.menuItems.findMany({
      where: eq(menuItems.competitorId, competitorId),
      orderBy: (menuItems, { asc }) => [asc(menuItems.dishName)],
    });
  }

  async getLocationCompetitors(locationId: string) {
    const competitorsList = await db.query.competitors.findMany({
      where: eq(competitors.locationId, locationId),
      with: {
        menuItems: true,
        menuImages: true,
      },
    });

    return competitorsList.map((competitor) => ({
      id: competitor.id,
      name: competitor.name,
      address: competitor.address,
      googleMapsUrl: competitor.googleMapsUrl,
      source: competitor.source,
      menuItemCount: competitor.menuItems.length,
      menuImageCount: competitor.menuImages.length,
    }));
  }
}

export const pricingService = new PricingService();
