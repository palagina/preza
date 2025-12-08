// Type definitions for the Preza Chrome Extension

export interface PresentationTheme {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  textColor: string;
}

export interface Slide {
  title: string;
  layout: 'title_slide' | 'bullet_points' | 'two_column' | 'quote' | 'big_number' | 'image_text' | 'image_full' | 'conclusion' | 'questions';
  content: string[];
  useImage?: boolean;
  imageIndex?: number;
  emphasis?: 'title' | 'content' | 'balanced';
  speakerNotes?: string;
}

export interface PresentationData {
  title: string;
  slides: Slide[];
  metadata?: {
    author?: string;
    date?: string;
    theme?: string;
    company?: string;
    subject?: string;
  };
}

export interface GeminiResponse {
  theme: PresentationTheme;
  slides: Slide[];
  remaining?: {
    hourly: number;
    monthly: number | null;
  };
  nextReset?: {
    hourly: number;
    monthly: number | null;
  };
}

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
  geminiApiKey: string;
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
