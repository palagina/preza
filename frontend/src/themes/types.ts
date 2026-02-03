// Theme Configuration Types for Preza Presentation Generator

export interface LayoutDefinition {
  // Title positioning and styling
  titleX: number;
  titleY: number;
  titleW: number;
  titleH: number;
  titleSize: number;
  titleBold?: boolean;
  titleColor: string;
  titleAlign?: 'left' | 'center' | 'right';
  
  // Content/text positioning and styling
  contentX: number;
  contentY: number;
  contentW: number;
  contentH: number;
  contentSize: number;
  contentColor: string;
  contentAlign?: 'left' | 'center' | 'right';
  
  // Image positioning (for image_text, image_full layouts)
  imageX?: number;
  imageY?: number;
  imageW?: number;
  imageH?: number;
  
  // Background (color hex or image path)
  background: string;
}

export interface ThemeFonts {
  head: string;
  body: string;
}

export interface ThemeColors {
  primary: string;
  secondary: string;
  accent: string;
  text: string;
  title: string;
  background: string;
  highlight: string;
}

export interface ThemeConfig {
  id: string;
  name: string;
  description: string;
  
  // Thumbnail previews for UI dropdown (3 images)
  thumbnails: [string, string, string];
  
  // Typography
  fonts: ThemeFonts;
  
  // Color palette
  colors: ThemeColors;
  
  // Layout definitions for each slide type
  layouts: {
    title_slide: LayoutDefinition;
    bullet_points: LayoutDefinition;
    two_column: LayoutDefinition;
    quote: LayoutDefinition;
    big_number: LayoutDefinition;
    conclusion: LayoutDefinition;
    image_text: LayoutDefinition;
    image_full: LayoutDefinition;
    questions: LayoutDefinition;
  };
}
