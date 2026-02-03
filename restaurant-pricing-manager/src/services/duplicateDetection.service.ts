import imghash from "imghash";
import { db } from "../db";
import { menuImages } from "../db/schema";
import { eq } from "drizzle-orm";

export class DuplicateDetectionService {
  async generateImageHash(imagePath: string): Promise<string> {
    try {
      const imageHash = await imghash.hash(imagePath, 16);
      return imageHash;
    } catch (error) {
      throw new Error(`Hash generation failed: ${(error as Error).message}`);
    }
  }

  async isDuplicate(imageHash: string, competitorId: string): Promise<boolean> {
    try {
      const existingImages = await db.query.menuImages.findMany({
        where: eq(menuImages.competitorId, competitorId),
      });

      for (const image of existingImages) {
        if (image.imageHash && this.calculateSimilarity(imageHash, image.imageHash) > 0.85) {
          return true;
        }
      }

      return false;
    } catch (error) {
      console.error("Duplicate detection error:", error);
      return false;
    }
  }

  private calculateSimilarity(hash1: string, hash2: string): number {
    if (hash1.length !== hash2.length) return 0;

    let matches = 0;
    for (let i = 0; i < hash1.length; i++) {
      if (hash1[i] === hash2[i]) matches++;
    }

    return matches / hash1.length;
  }

  async findSimilarImages(imageHash: string, competitorId: string, threshold: number = 0.85): Promise<string[]> {
    try {
      const existingImages = await db.query.menuImages.findMany({
        where: eq(menuImages.competitorId, competitorId),
      });

      const similarImages: string[] = [];

      for (const image of existingImages) {
        if (image.imageHash && this.calculateSimilarity(imageHash, image.imageHash) >= threshold) {
          similarImages.push(image.id);
        }
      }

      return similarImages;
    } catch (error) {
      console.error("Similar image search error:", error);
      return [];
    }
  }
}

export const duplicateDetectionService = new DuplicateDetectionService();
