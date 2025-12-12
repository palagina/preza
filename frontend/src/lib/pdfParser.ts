// PDF Parser using PDF.js
import * as pdfjsLib from 'pdfjs-dist';
// @ts-ignore - Vite handles this import with ?url
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { ParsedDocument } from '../types';

// Configure PDF.js worker - using local bundled file instead of CDN
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export async function parsePDF(file: File): Promise<ParsedDocument> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    
    let fullText = '';
    const pageCount = pdf.numPages;
    
    // Extract text from all pages
    for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item: any) => item.str)
        .join(' ');
      fullText += pageText + '\n\n';
    }
    
    return {
      text: fullText.trim(),
      metadata: {
        title: file.name,
        pageCount: pageCount,
      },
    };
  } catch (error) {
    throw new Error(`Failed to parse PDF: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}
