# Menu Image OCR Implementation Guide

## Overview

This system automatically extracts menu dishes and prices from downloaded Google Maps menu images using OCR (Optical Character Recognition). The processing runs in **parallel** with scraping, ensuring seamless operation without slowing down the main scraping workflow.

## Key Features

✅ **Parallel Processing** - OCR runs in background after each restaurant's images are downloaded  
✅ **Duplicate Detection** - Automatically skips duplicate/similar images using perceptual hashing  
✅ **Multi-Engine Support** - Tesseract.js (default) with provision for Google Cloud Vision API  
✅ **Confidence Scoring** - Each extracted item has a confidence score (0-100%)  
✅ **Automatic Validation** - Low confidence items flagged for review  
✅ **Unified Data** - OCR data stored alongside Swiggy data in same table  

## Architecture

### Service Components

1. **ImagePreprocessingService** - Enhances image quality for better OCR
2. **DuplicateDetectionService** - Detects and skips duplicate images
3. **OCRService** - Extracts text using Tesseract.js (with Google Vision option)
4. **TextExtractionService** - Parses OCR text into structured menu items
5. **MenuImageProcessorService** - Orchestrates the entire OCR pipeline

### Processing Flow

```
Restaurant Images Downloaded
         ↓
Parallel OCR Process Starts (Background)
         ↓
For Each Image:
  1. Generate perceptual hash
  2. Check for duplicates → Skip if duplicate
  3. Preprocess image (enhance, normalize)
  4. Run OCR (Tesseract.js)
  5. Extract dish names & prices
  6. Calculate confidence scores
  7. Save to database
         ↓
Continue Scraping Next Restaurant
```

## Database Schema Changes

### menuImages Table (New Columns)
- `imageHash` - Perceptual hash for duplicate detection
- `processed` - Boolean flag indicating if OCR completed
- `processingError` - Error message if processing failed

### menuItems Table (New Columns)
- `confidenceScore` - OCR confidence (0-100)
- `ocrEngine` - Which OCR engine was used (tesseract/google_vision)
- `menuImageId` - Reference to source image
- `needsReview` - Flag for low confidence items (<70%)

## Installation & Setup

### 1. Install Dependencies
Already installed:
```bash
bun add tesseract.js sharp imghash
```

### 2. Run Database Migration
```bash
bun run db:generate
bun run db:migrate
```

### 3. Configure Environment Variables
Add to your `.env` file:
```env
# OCR Configuration
ENABLE_GOOGLE_VISION=false
GOOGLE_CLOUD_VISION_API_KEY=your-api-key-here
OCR_CONFIDENCE_THRESHOLD=0.7
```

## How It Works

### Parallel Processing Workflow

When scraping runs:

1. **Phase 1: Google Maps Scraping**
   - Downloads restaurant info
   - Downloads menu images for Restaurant 1
   - **Immediately starts OCR processing in background** ⚡
   - Continues to Restaurant 2 (doesn't wait for OCR)
   - Downloads images for Restaurant 2
   - **Starts OCR for Restaurant 2 in background** ⚡
   - And so on...

2. **Phase 2: Swiggy Scraping**
   - Runs as before (unchanged)
   - OCR continues processing in background

3. **Result**
   - Scraping completes at normal speed
   - OCR results appear in database as they complete
   - Both Swiggy data and OCR data available for pricing analysis

### Duplicate Detection

Uses perceptual hashing to detect:
- Exact duplicates
- Rotated versions of same image
- Images taken at different angles
- Similar images (>85% similarity)

### Text Extraction

Recognizes multiple price formats:
- `₹199`
- `Rs. 199`
- `199/-`
- `199 only`
- `INR 199`

Cleans dish names by removing:
- Price symbols and numbers
- Common stop words (menu, price, rate, etc.)
- Extra whitespace

### Confidence Scoring

Factors considered:
- OCR engine confidence
- Dish name length (too short/long = lower score)
- Price reasonableness (₹10-₹5000 range)
- Presence of numbers in dish name (reduces score)

Items with confidence < 70% are flagged for review.

## Usage

### Automatic Processing

OCR runs automatically during scraping - no action needed!

### Manual Reprocessing

If you need to reprocess a specific image:

```typescript
import { menuImageProcessorService } from "./services/menuImageProcessor.service";

// Reprocess single image
await menuImageProcessorService.reprocessImage(imageId);

// Reprocess all images for a competitor
await menuImageProcessorService.processCompetitorImages(competitorId);
```

### Querying OCR Results

```typescript
// Get all menu items (includes both Swiggy and OCR data)
const items = await db.query.menuItems.findMany({
  where: eq(menuItems.competitorId, competitorId)
});

// Get only OCR-extracted items
const ocrItems = await db.query.menuItems.findMany({
  where: and(
    eq(menuItems.competitorId, competitorId),
    eq(menuItems.source, 'menu_image_ocr')
  )
});

// Get items needing review
const reviewItems = await db.query.menuItems.findMany({
  where: eq(menuItems.needsReview, true)
});
```

## Data Sources in Pricing Analysis

The pricing service automatically uses **all available data**:
- Swiggy scraped data (`source: 'swiggy'`)
- OCR extracted data (`source: 'menu_image_ocr'`)

Both sources are combined for comprehensive competitor analysis.

## Google Cloud Vision API (Optional Upgrade)

To enable Google Vision for higher accuracy:

1. Get API key from Google Cloud Console
2. Set environment variables:
   ```env
   ENABLE_GOOGLE_VISION=true
   GOOGLE_CLOUD_VISION_API_KEY=your-actual-api-key
   ```
3. Restart server

The system will automatically use both Tesseract and Google Vision, choosing the best result.

## Performance

### Processing Speed
- **Tesseract.js**: ~2-5 seconds per image
- **Google Vision**: ~1-2 seconds per image (requires API)

### Parallel Processing Benefits
- Scraping speed: **Unchanged** (no slowdown)
- OCR runs independently in background
- Results appear gradually as processing completes

### Resource Usage
- CPU: Moderate (image processing)
- Memory: ~50-100MB per concurrent OCR process
- Disk: Images stored in `data/menu_images/`

## Troubleshooting

### Low OCR Accuracy

**Problem**: Extracted text is incorrect or incomplete

**Solutions**:
1. Check image quality in `data/menu_images/`
2. Enable Google Vision API for better accuracy
3. Adjust preprocessing parameters in `imagePreprocessing.service.ts`

### Duplicate Images Not Detected

**Problem**: Same image processed multiple times

**Solutions**:
1. Check similarity threshold (default 85%)
2. Adjust in `duplicateDetection.service.ts`
3. Manually mark duplicates as processed

### Processing Errors

**Problem**: OCR fails for certain images

**Solutions**:
1. Check `processingError` field in `menuImages` table
2. View logs for detailed error messages
3. Reprocess failed images manually

### No Items Extracted

**Problem**: OCR runs but finds no menu items

**Possible Causes**:
- Image is not a menu (dish photo, exterior, etc.)
- Text too small or blurry
- Unusual menu layout

**Solutions**:
1. Check if image is actually a menu
2. Improve image quality
3. Adjust text extraction patterns

## Monitoring

### Check Processing Status

```sql
-- View processing status
SELECT 
  id, 
  processed, 
  processing_error 
FROM menu_images 
WHERE competitor_id = 'competitor-uuid';

-- Count extracted items by source
SELECT 
  source, 
  COUNT(*) as count,
  AVG(confidence_score) as avg_confidence
FROM menu_items
GROUP BY source;

-- Items needing review
SELECT 
  dish_name, 
  price, 
  confidence_score 
FROM menu_items 
WHERE needs_review = true;
```

### Logs

Watch console output during scraping:
```
🖼️  Processing images for competitor: abc-123
  [1/3] Processing image: img-1
  📸 Loading image from: /path/to/image.jpg
  🔧 Preprocessing image...
  🔍 Running OCR...
  📝 Extracting menu items from text...
  💾 Saving 12 items to database...
  ✅ Extracted 12 items (OCR confidence: 87.3%)
```

## File Structure

```
src/
├── services/
│   ├── imagePreprocessing.service.ts    # Image enhancement
│   ├── duplicateDetection.service.ts    # Duplicate detection
│   ├── ocr.service.ts                   # OCR engines
│   ├── textExtraction.service.ts        # Text parsing
│   ├── menuImageProcessor.service.ts    # Main orchestrator
│   └── scraping.service.ts              # Updated with parallel OCR
├── db/
│   └── schema.ts                        # Updated schema
└── ...

data/
└── menu_images/
    └── {competitor-id}/
        ├── menu_1.jpg
        ├── menu_2.jpg
        └── ...
```

## Best Practices

1. **Monitor Confidence Scores** - Review items with low confidence
2. **Check Duplicates** - Verify duplicate detection is working
3. **Validate Prices** - Cross-reference with Swiggy data when available
4. **Clean Data** - Periodically review and clean extracted items
5. **Optimize Images** - Better source images = better OCR results

## Future Enhancements

Potential improvements:
- Multi-language OCR support (Hindi, regional languages)
- ML-based layout detection
- Automatic dish categorization
- Price trend analysis over time
- Manual review dashboard UI

## Support

For issues or questions:
1. Check processing logs
2. Verify database schema is up to date
3. Test with sample images
4. Review confidence scores and error messages

---

**Implementation Complete** ✅  
OCR processing is now fully integrated and running in parallel with scraping!
