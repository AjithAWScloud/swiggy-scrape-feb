import { OCRResult } from "./ocr.service";

export interface ExtractedMenuItem {
  dishName: string;
  price: number;
  confidence: number;
  rawText: string;
}

export class TextExtractionService {
  private pricePatterns = [
    /₹\s*(\d+(?:\.\d{2})?)/g,
    /Rs\.?\s*(\d+(?:\.\d{2})?)/gi,
    /(\d+(?:\.\d{2})?)\s*\/-/g,
    /(\d+(?:\.\d{2})?)\s*only/gi,
    /INR\s*(\d+(?:\.\d{2})?)/gi,
  ];

  async extractMenuItems(ocrResult: OCRResult): Promise<ExtractedMenuItem[]> {
    const items: ExtractedMenuItem[] = [];
    const lines = ocrResult.text.split("\n").filter((line) => line.trim().length > 0);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      const prices = this.extractPrices(line);

      if (prices.length > 0) {
        const dishName = this.cleanDishName(line, prices);

        if (dishName && dishName.length > 2) {
          for (const price of prices) {
            items.push({
              dishName,
              price,
              confidence: ocrResult.confidence / 100,
              rawText: line,
            });
          }
        }
      }
    }

    return this.deduplicateItems(items);
  }

  private extractPrices(text: string): number[] {
    const prices: number[] = [];

    for (const pattern of this.pricePatterns) {
      const matches = text.matchAll(pattern);
      for (const match of matches) {
        const priceStr = match[1];
        const price = parseFloat(priceStr);

        if (price > 0 && price < 10000) {
          prices.push(price);
        }
      }
    }

    return [...new Set(prices)];
  }

  private cleanDishName(text: string, prices: number[]): string {
    let cleaned = text;

    for (const pattern of this.pricePatterns) {
      cleaned = cleaned.replace(pattern, "");
    }

    cleaned = cleaned
      .replace(/[₹$]/g, "")
      .replace(/Rs\.?/gi, "")
      .replace(/INR/gi, "")
      .replace(/\/-/g, "")
      .replace(/only/gi, "")
      .replace(/\s+/g, " ")
      .trim();

    const stopWords = ["menu", "price", "rate", "cost", "total", "subtotal", "tax", "gst"];
    const words = cleaned.split(" ");
    const filteredWords = words.filter(
      (word) => !stopWords.includes(word.toLowerCase()) && word.length > 1
    );

    return filteredWords.join(" ").trim();
  }

  private deduplicateItems(items: ExtractedMenuItem[]): ExtractedMenuItem[] {
    const seen = new Map<string, ExtractedMenuItem>();

    for (const item of items) {
      const key = `${item.dishName.toLowerCase()}_${item.price}`;

      if (!seen.has(key)) {
        seen.set(key, item);
      } else {
        const existing = seen.get(key)!;
        if (item.confidence > existing.confidence) {
          seen.set(key, item);
        }
      }
    }

    return Array.from(seen.values());
  }

  calculateConfidenceScore(
    ocrConfidence: number,
    dishName: string,
    price: number
  ): number {
    let score = ocrConfidence;

    if (dishName.length < 3) score *= 0.5;
    if (dishName.length > 50) score *= 0.7;

    if (price < 10 || price > 5000) score *= 0.6;

    const hasNumbers = /\d/.test(dishName);
    if (hasNumbers) score *= 0.8;

    return Math.min(Math.max(score, 0), 1);
  }
}

export const textExtractionService = new TextExtractionService();
