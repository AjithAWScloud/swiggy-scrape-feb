import { readFile } from "fs/promises";
import { db } from "../db";
import { menuImages, menuItems } from "../db/schema";
import { eq } from "drizzle-orm";
import { imagePreprocessingService } from "./imagePreprocessing.service";
import { duplicateDetectionService } from "./duplicateDetection.service";
import { ocrService } from "./ocr.service";
import { textExtractionService } from "./textExtraction.service";

export interface ProcessingResult {
  imageId: string;
  itemsExtracted: number;
  isDuplicate: boolean;
  error?: string;
}

export class MenuImageProcessorService {
  async processCompetitorImages(competitorId: string): Promise<ProcessingResult[]> {
    console.log(`\n🖼️  Processing images for competitor: ${competitorId}`);

    const images = await db.query.menuImages.findMany({
      where: eq(menuImages.competitorId, competitorId),
    });

    if (images.length === 0) {
      console.log("⚠️  No images found for this competitor");
      return [];
    }

    const results: ProcessingResult[] = [];

    for (let i = 0; i < images.length; i++) {
      const image = images[i];
      console.log(`\n  [${i + 1}/${images.length}] Processing image: ${image.id}`);

      try {
        const result = await this.processImage(image.id, image.localPath!, competitorId);
        results.push(result);

        await db
          .update(menuImages)
          .set({ processed: true })
          .where(eq(menuImages.id, image.id));
      } catch (error) {
        console.error(`  ❌ Failed to process image ${image.id}:`, error);
        
        const errorResult: ProcessingResult = {
          imageId: image.id,
          itemsExtracted: 0,
          isDuplicate: false,
          error: (error as Error).message,
        };
        results.push(errorResult);

        await db
          .update(menuImages)
          .set({
            processed: true,
            processingError: (error as Error).message,
          })
          .where(eq(menuImages.id, image.id));
      }
    }

    const totalItems = results.reduce((sum, r) => sum + r.itemsExtracted, 0);
    console.log(`\n✅ Completed processing ${images.length} images, extracted ${totalItems} menu items`);

    return results;
  }

  private async processImage(
    imageId: string,
    imagePath: string,
    competitorId: string
  ): Promise<ProcessingResult> {
    console.log(`  📸 Loading image from: ${imagePath}`);

    const imageHash = await duplicateDetectionService.generateImageHash(imagePath);

    await db
      .update(menuImages)
      .set({ imageHash })
      .where(eq(menuImages.id, imageId));

    const isDuplicate = await duplicateDetectionService.isDuplicate(imageHash, competitorId);

    if (isDuplicate) {
      console.log(`  ⏭️  Skipping duplicate image`);
      return {
        imageId,
        itemsExtracted: 0,
        isDuplicate: true,
      };
    }

    console.log(`  🔧 Preprocessing image...`);
    const preprocessed = await imagePreprocessingService.preprocessImage(imagePath);

    console.log(`  🔍 Running OCR...`);
    const ocrResult = await ocrService.extractText(preprocessed.buffer);

    console.log(`  📝 Extracting menu items from text...`);
    const extractedItems = await textExtractionService.extractMenuItems(ocrResult);

    console.log(`  💾 Saving ${extractedItems.length} items to database...`);
    for (const item of extractedItems) {
      const finalConfidence = textExtractionService.calculateConfidenceScore(
        item.confidence,
        item.dishName,
        item.price
      );

      await db.insert(menuItems).values({
        competitorId,
        dishName: item.dishName,
        price: item.price.toString(),
        source: "menu_image_ocr",
        confidenceScore: (finalConfidence * 100).toFixed(2),
        ocrEngine: "tesseract",
        menuImageId: imageId,
        needsReview: finalConfidence < 0.7,
      });
    }

    console.log(`  ✅ Extracted ${extractedItems.length} items (OCR confidence: ${ocrResult.confidence.toFixed(1)}%)`);

    return {
      imageId,
      itemsExtracted: extractedItems.length,
      isDuplicate: false,
    };
  }

  async reprocessImage(imageId: string): Promise<ProcessingResult> {
    const image = await db.query.menuImages.findFirst({
      where: eq(menuImages.id, imageId),
    });

    if (!image || !image.localPath) {
      throw new Error("Image not found or has no local path");
    }

    await db
      .delete(menuItems)
      .where(eq(menuItems.menuImageId, imageId));

    return await this.processImage(imageId, image.localPath, image.competitorId);
  }
}

export const menuImageProcessorService = new MenuImageProcessorService();
