// Type definitions for the Preza Chrome Extension

export interface Slide {
  title: string;
  layout:
    | 'title_slide'
    | 'title_and_content' | '1_title_and_content'
    | 'section_header'
    | 'two_content' | '1_two_content'
    | 'comparison' | '1_comparison'
    | 'title_only'
    | 'content_with_caption' | '1_content_with_caption'
    | 'picture_with_caption' | '1_picture_with_caption'
    | 'blank'
    | 'big_number'
    | 'quote';
  content: string[];
  useImage?: boolean;
  imageIndex?: number;
  imageSearch?: string;
  imageCredit?: string;
  speakerNotes?: string;
  imageData?: string;
}

export interface AIResponse {
  slides: Slide[];
  remaining?: {
    hourly: number;
    monthly: number;
  };
  used?: {
    hourly: number;
    monthly: number;
  };
  nextReset?: {
    hourly: number | null;
    monthly: number | null;
  };
}

export type GeminiResponse = AIResponse;

export interface ParsedDocument {
  text: string;
  images?: string[]; // Base64 encoded images
  metadata?: {
    title?: string;
    author?: string;
    pageCount?: number;
  };
}

export interface ApiKeyConfig {
  provider: 'openai' | 'gemini';
  apiKey: string;
}

export type FileType = 'pdf' | 'docx' | 'image' | 'text';

export interface ProcessingStatus {
  stage: 'idle' | 'parsing' | 'analyzing' | 'generating' | 'complete' | 'downloaded' | 'error';
  statusKey: string;
  progress?: number;
  fileName?: string;
  fileIndex?: number;
  fileCount?: number;
  errorMessage?: string;
}
