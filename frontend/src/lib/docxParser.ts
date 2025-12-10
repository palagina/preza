// DOCX Parser using Mammoth.js
import mammoth from 'mammoth';
import type { ParsedDocument } from '../types';

export async function parseDOCX(file: File): Promise<ParsedDocument> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    
    return {
      text: result.value.trim(),
      metadata: {
        title: file.name,
      },
    };
  } catch (error) {
    throw new Error(`Failed to parse DOCX: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

export async function parseDOCXWithImages(file: File): Promise<ParsedDocument> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    
    // Extract both text and images
    const textResult = await mammoth.extractRawText({ arrayBuffer });
    const htmlResult = await mammoth.convertToHtml({ arrayBuffer });
    
    // Extract base64 images from HTML
    const images: string[] = [];
    const imgRegex = /<img[^>]+src="([^">]+)"/g;
    let match;
    
    while ((match = imgRegex.exec(htmlResult.value)) !== null) {
      images.push(match[1]);
    }
    
    return {
      text: textResult.value.trim(),
      images: images.length > 0 ? images : undefined,
      metadata: {
        title: file.name,
      },
    };
  } catch (error) {
    throw new Error(`Failed to parse DOCX: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}
