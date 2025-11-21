// Image Parser - converts images to base64
import type { ParsedDocument } from '../types';

export async function parseImage(file: File): Promise<ParsedDocument> {
  try {
    const base64 = await fileToBase64(file);
    
    return {
      text: `Image: ${file.name}`,
      images: [base64],
      metadata: {
        title: file.name,
      },
    };
  } catch (error) {
    console.error('Error parsing image:', error);
    throw new Error(`Failed to parse image: ${error instanceof Error ? error.message : 'Unknown error'}`);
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
