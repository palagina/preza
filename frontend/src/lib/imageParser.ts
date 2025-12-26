// Image Parser - converts images to base64 with compression
import type { ParsedDocument } from '../types';

// Compression settings
const MAX_WIDTH = 1920;  // Max width for images
const MAX_HEIGHT = 1080; // Max height for images
const JPEG_QUALITY = 0.85; // JPEG compression quality (0-1)

export async function parseImage(file: File): Promise<ParsedDocument> {
  try {
    // Check file size before parsing (10MB limit per file)
    const fileSizeMB = file.size / (1024 * 1024);
    
    if (fileSizeMB > 10) {
      throw new Error(`Image "${file.name}" is too large (${fileSizeMB.toFixed(1)}MB). Maximum file size is 10MB. Please compress the image or use a smaller version.`);
    }
    
    console.log(`[Image Parser] Processing "${file.name}": ${fileSizeMB.toFixed(2)}MB (original)`);
    
    // Compress image before converting to base64
    const compressedBase64 = await compressAndConvertImage(file);
    
    // Check compressed size
    const compressedSizeMB = (compressedBase64.length / (1024 * 1024)).toFixed(2);
    const compressionRatio = ((1 - (parseFloat(compressedSizeMB) / fileSizeMB)) * 100).toFixed(0);
    console.log(`[Image Parser] Compressed "${file.name}": ${compressedSizeMB}MB (${compressionRatio}% smaller)`);
    
    return {
      text: '', // No text content for images - will be handled by prompt generation
      images: [compressedBase64],
      metadata: {
        title: file.name,
      },
    };
  } catch (error) {
    throw new Error(`Failed to parse image: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Compress and convert image to base64
 * Resizes to max dimensions and applies JPEG compression
 */
async function compressAndConvertImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();
    
    reader.onload = (e) => {
      img.src = e.target?.result as string;
    };
    
    reader.onerror = () => {
      reject(new Error('Failed to read file'));
    };
    
    img.onload = () => {
      try {
        // Calculate new dimensions maintaining aspect ratio
        let width = img.width;
        let height = img.height;
        
        if (width > MAX_WIDTH || height > MAX_HEIGHT) {
          const widthRatio = MAX_WIDTH / width;
          const heightRatio = MAX_HEIGHT / height;
          const ratio = Math.min(widthRatio, heightRatio);
          
          width = Math.floor(width * ratio);
          height = Math.floor(height * ratio);
          
          console.log(`[Image Parser] Resizing from ${img.width}x${img.height} to ${width}x${height}`);
        }
        
        // Create canvas and draw resized image
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Failed to get canvas context'));
          return;
        }
        
        // Use better image smoothing
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        
        // Draw image
        ctx.drawImage(img, 0, 0, width, height);
        
        // Convert to base64 with compression
        // Use JPEG for better compression (unless it's PNG with transparency)
        const mimeType = file.type === 'image/png' && hasTransparency(ctx, width, height)
          ? 'image/png'
          : 'image/jpeg';
        
        const compressedBase64 = canvas.toDataURL(mimeType, JPEG_QUALITY);
        resolve(compressedBase64);
      } catch (error) {
        reject(error);
      }
    };
    
    img.onerror = () => {
      reject(new Error('Failed to load image'));
    };
    
    reader.readAsDataURL(file);
  });
}

/**
 * Check if image has transparency (alpha channel)
 */
function hasTransparency(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  try {
    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;
    
    // Check every 10th pixel for alpha < 255 (transparent)
    for (let i = 3; i < data.length; i += 40) {
      if (data[i] < 255) {
        return true;
      }
    }
    return false;
  } catch (error) {
    // If we can't check, assume no transparency
    return false;
  }
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result);
    };
    
    reader.onerror = () => {
      reject(new Error('Failed to read file'));
    };
    
    reader.readAsDataURL(file);
  });
}

// Get mime type for Gemini API
export function getMimeType(file: File): string {
  return file.type || 'image/jpeg';
}

// Extract base64 data without the data URL prefix
export function extractBase64Data(dataUrl: string): string {
  const parts = dataUrl.split(',');
  return parts.length > 1 ? parts[1] : dataUrl;
}
