import Tesseract from "tesseract.js";

export interface OCRResult {
  text: string;
  confidence: number;
  words: Array<{
    text: string;
    confidence: number;
    bbox: { x0: number; y0: number; x1: number; y1: number };
  }>;
}

export interface OCREngine {
  name: string;
  extractText(imageBuffer: Buffer): Promise<OCRResult>;
}

class TesseractEngine implements OCREngine {
  name = "tesseract";

  async extractText(imageBuffer: Buffer): Promise<OCRResult> {
    try {
      const result = await Tesseract.recognize(imageBuffer, "eng", {
        logger: (m) => {
          if (m.status === "recognizing text") {
            console.log(`Tesseract progress: ${Math.round(m.progress * 100)}%`);
          }
        },
      });

      const words = (result.data.words || []).map((word: any) => ({
        text: word.text,
        confidence: word.confidence,
        bbox: word.bbox,
      }));

      return {
        text: result.data.text,
        confidence: result.data.confidence,
        words,
      };
    } catch (error) {
      throw new Error(`Tesseract OCR failed: ${(error as Error).message}`);
    }
  }
}

class GoogleVisionEngine implements OCREngine {
  name = "google_vision";
  private apiKey: string;
  private enabled: boolean;

  constructor() {
    this.apiKey = process.env.GOOGLE_CLOUD_VISION_API_KEY || "";
    this.enabled = process.env.ENABLE_GOOGLE_VISION === "true" && !!this.apiKey;
  }

  async extractText(imageBuffer: Buffer): Promise<OCRResult> {
    if (!this.enabled) {
      throw new Error("Google Vision API is not enabled or configured");
    }

    try {
      const base64Image = imageBuffer.toString("base64");

      const response = await fetch(
        `https://vision.googleapis.com/v1/images:annotate?key=${this.apiKey}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            requests: [
              {
                image: {
                  content: base64Image,
                },
                features: [
                  {
                    type: "TEXT_DETECTION",
                    maxResults: 50,
                  },
                ],
              },
            ],
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`Google Vision API error: ${response.statusText}`);
      }

      const data = await response.json();
      const textAnnotations = data.responses[0]?.textAnnotations || [];

      if (textAnnotations.length === 0) {
        return {
          text: "",
          confidence: 0,
          words: [],
        };
      }

      const fullText = textAnnotations[0]?.description || "";
      const words = textAnnotations.slice(1).map((annotation: any) => ({
        text: annotation.description,
        confidence: annotation.confidence || 0.9,
        bbox: {
          x0: annotation.boundingPoly?.vertices[0]?.x || 0,
          y0: annotation.boundingPoly?.vertices[0]?.y || 0,
          x1: annotation.boundingPoly?.vertices[2]?.x || 0,
          y1: annotation.boundingPoly?.vertices[2]?.y || 0,
        },
      }));

      return {
        text: fullText,
        confidence: 0.9,
        words,
      };
    } catch (error) {
      throw new Error(`Google Vision OCR failed: ${(error as Error).message}`);
    }
  }
}

export class OCRService {
  private engines: OCREngine[];

  constructor() {
    this.engines = [new TesseractEngine()];

    const googleVision = new GoogleVisionEngine();
    if (process.env.ENABLE_GOOGLE_VISION === "true") {
      this.engines.push(googleVision);
    }
  }

  async extractText(imageBuffer: Buffer, engineName?: string): Promise<OCRResult> {
    const engine = engineName
      ? this.engines.find((e) => e.name === engineName)
      : this.engines[0];

    if (!engine) {
      throw new Error(`OCR engine '${engineName}' not found`);
    }

    console.log(`🔍 Running OCR with ${engine.name}...`);
    return await engine.extractText(imageBuffer);
  }

  async extractTextMultiEngine(imageBuffer: Buffer): Promise<OCRResult[]> {
    const results: OCRResult[] = [];

    for (const engine of this.engines) {
      try {
        const result = await engine.extractText(imageBuffer);
        results.push(result);
      } catch (error) {
        console.error(`OCR engine ${engine.name} failed:`, error);
      }
    }

    return results;
  }

  buildConsensus(results: OCRResult[]): OCRResult {
    if (results.length === 0) {
      return { text: "", confidence: 0, words: [] };
    }

    if (results.length === 1) {
      return results[0];
    }

    const bestResult = results.reduce((best, current) =>
      current.confidence > best.confidence ? current : best
    );

    return bestResult;
  }
}

export const ocrService = new OCRService();
