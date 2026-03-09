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
  
  // Dynamic sizing for long content
  contentSizeSmall?: number;        // Smaller font size for long content
  contentLengthThreshold?: number;  // Character count to trigger smaller font
  contentCountThreshold?: number;   // Item count to trigger smaller font (for two-column)
  lineSpacingTight?: number;        // Tight line spacing value
  lineSpacingNormal?: number;       // Normal line spacing value
  
  // Image positioning (for image_text, image_full layouts)
  imageX?: number;
  imageY?: number;
  imageW?: number;
  imageH?: number;
  
  // Two-column layout positioning (for two_column layout)
  leftColumnX?: number;   // X position of left column
  leftColumnY?: number;   // Y position of left column
  leftColumnW?: number;   // Width of left column
  leftColumnH?: number;   // Height of left column
  rightColumnX?: number;  // X position of right column
  rightColumnW?: number;  // Width of right column
  dividerX?: number;      // X position of divider line
  
  // Background (color hex or image path)
  background: string;
  bignumberColor?: string;
  bignumberSize?: number;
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
  
  // Layout definitions for each slide type
  layouts: {
    title_slide: LayoutDefinition;
    bullet_points: LayoutDefinition;
    bullet_points_half: LayoutDefinition;
    two_column: LayoutDefinition;
    quote: LayoutDefinition;
    big_number: LayoutDefinition;
    conclusion: LayoutDefinition;
    image_text: LayoutDefinition;
    image_full: LayoutDefinition;
    questions: LayoutDefinition;
  };
}
