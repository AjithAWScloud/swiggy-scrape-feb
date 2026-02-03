import sharp from "sharp";

export interface PreprocessedImage {
  buffer: Buffer;
  width: number;
  height: number;
  format: string;
}

export class ImagePreprocessingService {
  async preprocessImage(imagePath: string): Promise<PreprocessedImage> {
    try {
      const image = sharp(imagePath);
      const metadata = await image.metadata();

      let processedImage = image
        .rotate()
        .resize(2000, 2000, {
          fit: "inside",
          withoutEnlargement: true,
        })
        .greyscale()
        .normalize()
        .sharpen()
        .threshold(128, { greyscale: true });

      const buffer = await processedImage.png().toBuffer();
      const finalMetadata = await sharp(buffer).metadata();

      return {
        buffer,
        width: finalMetadata.width || 0,
        height: finalMetadata.height || 0,
        format: finalMetadata.format || "png",
      };
    } catch (error) {
      throw new Error(`Image preprocessing failed: ${(error as Error).message}`);
    }
  }

  async enhanceForOCR(imageBuffer: Buffer): Promise<Buffer> {
    try {
      return await sharp(imageBuffer)
        .greyscale()
        .normalize()
        .sharpen({ sigma: 1.5 })
        .modulate({ brightness: 1.2 })
        .linear(1.3, 0)
        .png()
        .toBuffer();
    } catch (error) {
      throw new Error(`OCR enhancement failed: ${(error as Error).message}`);
    }
  }

  async normalizeOrientation(imageBuffer: Buffer): Promise<Buffer> {
    try {
      return await sharp(imageBuffer)
        .rotate()
        .png()
        .toBuffer();
    } catch (error) {
      throw new Error(`Orientation normalization failed: ${(error as Error).message}`);
    }
  }
}

export const imagePreprocessingService = new ImagePreprocessingService();
