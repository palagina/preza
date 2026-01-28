// PowerPoint Generator using PptxGenJS
import PptxGenJS from 'pptxgenjs';
import type { PresentationData, Slide, PresentationTheme } from '../types';
import { THEMES, ThemeDefinition, ThemeColor } from './themes';

export class PowerPointGenerator {
  private pptx: PptxGenJS;
  private theme: PresentationTheme;
  private images: string[] = [];
  private activeThemeDef: ThemeDefinition;
  private slideIndex = 0;

  constructor() {
    this.pptx = new PptxGenJS();
    // Default theme
    this.theme = {
      primaryColor: '#1F4788',
      secondaryColor: '#E8F2FF',
      accentColor: '#60A5FA',
      textColor: '#1F2937'
    };
    this.activeThemeDef = THEMES.corporate;
  }

  private setupDefaults() {
    // Brand/metadata cleared by default — only set if provided in `data.metadata`.
    this.pptx.author = '';
    this.pptx.company = '';
    this.pptx.revision = '1';
    this.pptx.subject = '';
    this.pptx.layout = 'LAYOUT_16x9';

    // Professional default font from active theme
    this.pptx.theme = { 
      headFontFace: this.activeThemeDef.fonts.head, 
      bodyFontFace: this.activeThemeDef.fonts.body 
    };
  }

  /**
   * Define Master Slides for consistent professional layout
   */
  private defineMasters() {
    // Clean color strings (remove #)
    const primary = this.theme.primaryColor.replace('#', '');
    const secondary = this.theme.secondaryColor.replace('#', '');
    const accent = this.theme.accentColor.replace('#', '');
    const text = this.theme.textColor.replace('#', '');

    // Map current PresentationTheme (colors) to ThemeColor interface
    const themeColors: ThemeColor = {
      primary,
      secondary,
      accent,
      text,
      background: this.activeThemeDef.colors.background || 'FFFFFF',
      highlight: this.activeThemeDef.colors.highlight || accent
    };

    // Use the active theme definition to create masters
    const titleMaster = this.activeThemeDef.masters.title(themeColors);
    const contentMaster = this.activeThemeDef.masters.content(themeColors);
    const darkMaster = this.activeThemeDef.masters.dark(themeColors);

    this.pptx.defineSlideMaster(titleMaster);
    this.pptx.defineSlideMaster(contentMaster);
    this.pptx.defineSlideMaster(darkMaster);
  }

  /**
   * Add a professionally styled image with shadow, border, and rounded corners
   */
  private async addStyledImage(
    slide: any,
    imageData: string,
    x: number,
    y: number,
    w: number,
    h: number,
    options: { shadow?: boolean; border?: boolean; rounded?: boolean } = {}
  ): Promise<void> {
    const { shadow = true, border = false, rounded = true } = options;

    // Load image to get intrinsic dimensions so we can preserve aspect ratio
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Image load error'));
      i.src = imageData;
    }).catch(() => null as any);

    // Fallback: if we couldn't load, just insert into the box using contain
    if (!img) {
      if (shadow) {
        slide.addShape(this.pptx.ShapeType.rect, {
          x: x + 0.08,
          y: y + 0.08,
          w,
          h,
          fill: { color: '000000', transparency: 85 },
          line: { type: 'none' },
          rectRadius: rounded ? 0.1 : 0
        });
      }

      slide.addImage({
        data: imageData,
        x,
        y,
        w,
        h,
        rounding: rounded,
        sizing: { type: 'contain' }
      });

      if (border) {
        slide.addShape(this.pptx.ShapeType.rect, {
          x,
          y,
          w,
          h,
          fill: { type: 'none' },
          line: { color: this.theme.accentColor.replace('#', ''), width: 1 },
          rectRadius: rounded ? 0.1 : 0
        });
      }

      return;
    }

    const intrinsicW = img.width;
    const intrinsicH = img.height;
    const intrinsicRatio = intrinsicW / intrinsicH;

    // Box aspect ratio
    const boxRatio = w / h;

    // Determine scaled dimensions preserving aspect ratio (CRITICAL: never distort user images)
    // This ensures user-uploaded photos maintain their original proportions
    let drawW = w;
    let drawH = h;
    if (intrinsicRatio > boxRatio) {
      // Image is wider than box -> fit width, scale height proportionally
      drawW = w;
      drawH = w / intrinsicRatio;
    } else {
      // Image is taller than box -> fit height, scale width proportionally
      drawH = h;
      drawW = h * intrinsicRatio;
    }

    // Center image within box (maintains aspect ratio, adds letterboxing if needed)
    const offsetX = x + (w - drawW) / 2;
    const offsetY = y + (h - drawH) / 2;

    // Add shadow behind the actual drawn image (slightly offset)
    if (shadow) {
      slide.addShape(this.pptx.ShapeType.rect, {
        x: offsetX + 0.08,
        y: offsetY + 0.08,
        w: drawW,
        h: drawH,
        fill: { color: '000000', transparency: 85 },
        line: { type: 'none' },
        rectRadius: rounded ? 0.1 : 0
      });
    }

    // Add the image at computed size (preserves aspect ratio)
    slide.addImage({
      data: imageData,
      x: offsetX,
      y: offsetY,
      w: drawW,
      h: drawH,
      rounding: rounded
    });

    // Add border around the drawn image
    if (border) {
      slide.addShape(this.pptx.ShapeType.rect, {
        x: offsetX,
        y: offsetY,
        w: drawW,
        h: drawH,
        fill: { type: 'none' },
        line: { color: this.theme.accentColor.replace('#', ''), width: 1 },
        rectRadius: rounded ? 0.1 : 0
      });
    }
  }


  private isSmallFont(fontName: string): boolean {
    const smallFonts = [
      'calibri', 
      'calibri light',
      'segoe ui light', 
      'times new roman',
      'candara', 
      'corbel', 
      'garamond'
    ];
    return smallFonts.some(f => fontName.toLowerCase().includes(f));
  }

  // Adaptive font sizing: shrink font when content is long so it fits slide
  private adaptFontSizeByCharCount(totalChars: number, baseSize: number, minSize = 10): number {
    if (!totalChars || totalChars <= 150) return baseSize;
    if (totalChars <= 300) return Math.max(minSize, baseSize - 4);
    if (totalChars <= 500) return Math.max(minSize, baseSize - 6);
    if (totalChars <= 650) return Math.max(minSize, baseSize - 8);
    if (totalChars <= 800) return Math.max(minSize, baseSize - 12);
    // Very long content: enforce small readable size
    return minSize;
  }

  async generatePresentation(
    data: PresentationData,
    theme: PresentationTheme,
    images: string[] = [],
    isDevelopment: boolean = false
  ): Promise<{ fileName: string; blob: Blob }> {
    // Store dev mode flag for use in slide creation
    (this as any).isDevelopment = isDevelopment;
    console.log(`[PptxGenerator] isDevelopment: ${isDevelopment}`);
    
    // Select theme definition
    const requestedThemeId = data.metadata?.theme?.toLowerCase();
    console.log(`[PptxGenerator] Requested theme: "${requestedThemeId}" from metadata.theme: "${data.metadata?.theme}"`);
    console.log(`[PptxGenerator] Available themes: ${Object.keys(THEMES).join(', ')}`);
    
    if (requestedThemeId && THEMES[requestedThemeId]) {
      this.activeThemeDef = THEMES[requestedThemeId];
      console.log(`[PptxGenerator] ✅ Using requested theme: ${this.activeThemeDef.name} (${this.activeThemeDef.id})`);
    } else {
      // Select random theme if not specified or invalid
      const themeKeys = Object.keys(THEMES);
      const randomKey = themeKeys[Math.floor(Math.random() * themeKeys.length)];
      this.activeThemeDef = THEMES[randomKey];
      console.log(`[PptxGenerator] ⚠️ Theme "${requestedThemeId}" not found, using random theme: ${this.activeThemeDef.name} (${this.activeThemeDef.id})`);
    }

    this.setupDefaults();
    
    // Override theme colors with THEMES definition for consistency
    // This ensures text colors contrast properly with backgrounds
    this.theme = {
      primaryColor: `#${this.activeThemeDef.colors.primary}`,
      secondaryColor: `#${this.activeThemeDef.colors.secondary}`,
      accentColor: `#${this.activeThemeDef.colors.accent}`,
      textColor: `#${this.activeThemeDef.colors.text}`
    };
    console.log(`[PptxGenerator] Using theme colors - text: ${this.theme.textColor}, bg: ${this.activeThemeDef.colors.background}`);
    
    this.images = images;
    if (data.title) this.pptx.title = data.title;

    if (data.metadata?.author) {
      this.pptx.author = data.metadata.author;
    }
    if (data.metadata?.company) {
      this.pptx.company = data.metadata.company;
    }
    if (data.metadata?.subject) {
      this.pptx.subject = data.metadata.subject;
    }

    // Initialize Masters with the current theme
    this.defineMasters();

    this.slideIndex = 0;
    for (const slideData of data.slides) {
      await this.createSlide(slideData);
      this.slideIndex++;
    }

    // Sanitize filename: remove invalid characters
    const sanitizedTitle = (data.title || 'Presentation')
      .replace(/[\x00-\x1F\x7F]/g, '') // Remove control characters
      .replace(/[<>:"/\\|?*]/g, '_') // Replace filesystem-unsafe chars
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim()
      .substring(0, 100); // Limit length to avoid issues
    
    const fileName = `${sanitizedTitle}.pptx`;
    
    // Generate the PPTX as a blob (only call write once)
    const blob = await this.pptx.write({ outputType: 'blob' }) as Blob;
    
    if (!blob || blob.size === 0) {
      throw new Error('Failed to generate presentation file');
    }
    
    // Trigger browser download using the blob
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (downloadError) {
      throw new Error('Failed to download presentation. Please try again.');
    }
    
    // Return both filename and blob (same blob for consistency)
    return { fileName, blob };
  }

  private async createSlide(slideData: Slide): Promise<void> {
    let slide;

    // Skip slides with image layouts that don't have images
    if (slideData.layout === 'image_full' || slideData.layout === 'image_text') {
      const imageSource = slideData.imageData || (slideData.useImage && slideData.imageIndex !== undefined && this.images[slideData.imageIndex]);
      if (!imageSource) {
        return; // Don't create the slide
      }
      
      // Validate image data format
      if (typeof imageSource !== 'string' || !imageSource.startsWith('data:image/')) {
        return;
      }
    }

    // Fallback for empty or sparse two_column slides
    if (slideData.layout === 'two_column') {
      if (!slideData.content || slideData.content.length === 0) {
        // No content: convert to section header (title slide)
        slideData.layout = 'title_slide';
      } else if (slideData.content.length === 1) {
        // Only 1 point: convert to bullet points (looks better than half-empty columns)
        slideData.layout = 'bullet_points';
      }
    }

    // Select Master based on layout
    switch (slideData.layout) {
      case 'title_slide':
        slide = this.pptx.addSlide({ masterName: 'MASTER_TITLE' });
        this.createTitleSlide(slide, slideData);
        break;
      case 'quote':
      case 'big_number':
      case 'conclusion':
      case 'image_full':
        slide = this.pptx.addSlide({ masterName: 'MASTER_DARK' });
        break;
      default:
        slide = this.pptx.addSlide({ masterName: 'MASTER_CONTENT' });
    }

    // Add subtle transition to all slides
    // (PptxGenJS does not support slide transitions directly)

    // Route to specific layout handler
    // Note: We pass the slide object which now has the master background applied
    switch (slideData.layout) {
      case 'title_slide':
        // Handled above
        break;
      case 'bullet_points':
        this.createBulletPointsSlide(slide, slideData);
        break;
      case 'two_column':
        this.createTwoColumnSlide(slide, slideData);
        break;
      case 'quote':
        this.createQuoteSlide(slide, slideData);
        break;
      case 'big_number':
        this.createBigNumberSlide(slide, slideData);
        break;
      case 'conclusion':
        this.createConclusionSlide(slide, slideData);
        break;
      case 'image_text':
        await this.createImageTextSlide(slide, slideData);
        break;
      case 'image_full':
        this.createImageFullSlide(slide, slideData);
        break;
      case 'questions':
        this.createQuestionsSlide(slide, slideData);
        break;
      default:
        this.createBulletPointsSlide(slide, slideData);
    }

    // Add speaker notes (including image credits if present)
    let notes = slideData.speakerNotes || '';
    if (slideData.imageCredit) {
      notes += (notes ? '\n\n' : '') + slideData.imageCredit;
    }
    if (notes) {
      slide.addNotes(notes);
    }
  }

  private createTitleSlide(slide: any, data: Slide): void {
    const titleColor = this.getTitleTextColor();
    // Randomly select a title layout variant to provide visual variety
    const variant = Math.floor(Math.random() * 3);

    if (variant === 0) {
      this.renderFrameTitle(slide, data, titleColor);
    } else if (variant === 1) {
      this.renderCenteredTitle(slide, data, titleColor);
    } else {
      this.renderMinimalTitle(slide, data, titleColor);
    }

    // Add theme name label in development mode
    if ((this as any).isDevelopment && this.activeThemeDef) {
      slide.addText(`Theme: ${this.activeThemeDef.name}`, {
        x: 0.3,
        y: 7.0,
        w: 3,
        h: 0.3,
        fontSize: 10,
        color: titleColor === 'FFFFFF' ? 'FFFFFF' : '666666',
        align: 'left',
        valign: 'bottom',
        italic: true
      });
    }
  }

  private getTitleTextColor(): string {
    // Title slides have dark backgrounds - always use white/light text for contrast
    return 'FFFFFF';
  }

  /**
   * Get appropriate title color for content slides based on background brightness
   * Dark backgrounds (elegant, etc.) need light text, light backgrounds need dark text
   */
  private getContentTitleColor(): string {
    const bgColor = this.activeThemeDef.colors.background;
    // Check if background is dark (simple heuristic: if hex value is below threshold)
    const isDarkBg = this.isColorDark(bgColor);
    if (isDarkBg) {
      // Use white or accent color for dark backgrounds
      return 'FFFFFF';
    }
    return this.theme.primaryColor.replace('#', '');
  }

  /**
   * Get appropriate text color for content based on background brightness
   */
  private getContentTextColor(): string {
    const bgColor = this.activeThemeDef.colors.background;
    const isDarkBg = this.isColorDark(bgColor);
    if (isDarkBg) {
      return 'FFFFFF';
    }
    return this.theme.textColor.replace('#', '');
  }

  /**
   * Check if a hex color is dark (low luminance)
   */
  private isColorDark(hexColor: string): boolean {
    const hex = hexColor.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    // Calculate relative luminance
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance < 0.5;
  }

  private renderFrameTitle(slide: any, data: Slide, titleColor: string): void {
    // 1. Add a decorative "frame" border slightly offset from edges
    slide.addShape(this.pptx.ShapeType.rect, {
      x: 0.3,
      y: 0.3,
      w: '94%',
      h: '90%',
      fill: { type: 'none' },
      line: { color: this.theme.accentColor.replace('#', ''), width: 1, transparency: 70 }
    });

    // 2. Add a geometric accent in the top-right corner
    const highlightColor = this.activeThemeDef.colors.highlight || this.theme.accentColor.replace('#', '');
    
    slide.addShape(this.pptx.ShapeType.rect, {
      x: 9.0,
      y: 0.3,
      w: 0.7,
      h: 0.1,
      fill: { color: highlightColor }
    });
    slide.addShape(this.pptx.ShapeType.rect, {
      x: 9.6,
      y: 0.3,
      w: 0.1,
      h: 0.7,
      fill: { color: highlightColor }
    });

    // Only render title/subtitle if provided
    if (data.title) {
      slide.addText(data.title, {
        x: 0.8,
        y: 2.0,
        w: 8.5,
        h: 1.5,
        fontSize: 54,
        bold: true,
        color: titleColor,
        align: 'left',
        valign: 'bottom',
        fontFace: this.activeThemeDef.fonts.head,
        shadow: { type: 'outer', blur: 6, offset: 3, color: '000000', opacity: 0.3 }
      });
    }

    // Decorative line under title
    slide.addShape(this.pptx.ShapeType.line, {
      x: 0.8,
      y: 3.6,
      w: 1.5,
      h: 0,
      line: { color: highlightColor, width: 3 }
    });

    // Subtitle
    if (data.content && data.content.length > 0 && data.content[0]) {
      slide.addText(data.content[0], {
        x: 0.8,
        y: 3.8,
        w: 8.5,
        h: 1.0,
        fontSize: 24,
        color: this.theme.secondaryColor.replace('#', ''),
        align: 'left',
        valign: 'top',
        italic: true
      });
    }
  }

  private renderCenteredTitle(slide: any, data: Slide, titleColor: string): void {
    // "Card" style - centered box with shadow
    
    // Semi-transparent backdrop card
    slide.addShape(this.pptx.ShapeType.rect, {
      x: 1.5,
      y: 1.5,
      w: 7.0,
      h: 4.5,
      fill: { color: '000000', transparency: 60 },
      rectRadius: 0.2
    });
    
    // Inner border
    slide.addShape(this.pptx.ShapeType.rect, {
      x: 1.7,
      y: 1.7,
      w: 6.6,
      h: 4.1,
      fill: { type: 'none' },
      line: { color: 'FFFFFF', width: 1, transparency: 50 },
      rectRadius: 0.1
    });

    if (data.title) {
      slide.addText(data.title, {
        x: 1.7,
        y: 2.2,
        w: 6.6,
        h: 2.0,
        fontSize: 48,
        bold: true,
        color: titleColor,
        align: 'center',
        valign: 'middle',
        fontFace: this.activeThemeDef.fonts.head,
      });
    }

    // Divider
    slide.addShape(this.pptx.ShapeType.line, {
      x: 3.5,
      y: 4.2,
      w: 3.0,
      h: 0,
      line: { color: this.theme.accentColor.replace('#', ''), width: 2 }
    });

    if (data.content && data.content.length > 0 && data.content[0]) {
      slide.addText(data.content[0], {
        x: 1.7,
        y: 4.4,
        w: 6.6,
        h: 1.0,
        fontSize: 20,
        color: this.theme.secondaryColor.replace('#', ''),
        align: 'center',
        valign: 'top'
      });
    }
  }

  private renderMinimalTitle(slide: any, data: Slide, titleColor: string): void {
    // "Minimal" style - clean, relies on master background
    // Adds a strong vertical bar to anchor the text
    
    const highlightColor = this.activeThemeDef.colors.highlight || this.theme.accentColor.replace('#', '');

    // Vertical anchor bar
    slide.addShape(this.pptx.ShapeType.rect, {
      x: 1.0,
      y: 2.2,
      w: 0.15,
      h: 3.0,
      fill: { color: highlightColor }
    });

    if (data.title) {
      slide.addText(data.title, {
        x: 1.4,
        y: 2.0,
        w: 8.0,
        h: 2.0,
        fontSize: 60,
        bold: true,
        color: titleColor,
        align: 'left',
        valign: 'bottom',
        fontFace: this.activeThemeDef.fonts.head,
        shadow: { type: 'outer', blur: 4, offset: 2, color: '000000', opacity: 0.4 }
      });
    }

    if (data.content && data.content.length > 0 && data.content[0]) {
      slide.addText(data.content[0], {
        x: 1.4,
        y: 4.2,
        w: 8.0,
        h: 1.0,
        fontSize: 24,
        color: this.theme.secondaryColor.replace('#', ''),
        align: 'left',
        valign: 'top'
      });
    }
  }

  private createBulletPointsSlide(slide: any, data: Slide): void {
    // Text-only bullet points with 3 visual variations
    // Cycle through 3 variations based on slide index to create visual interest
    let variant = this.slideIndex % 3;

    // Split Bullet Points (variant 1) has a narrow text column.
    // If content is too long (>300 chars), force a switch to Classic layout (variant 0) which has more width.
    if (variant === 1) {
      const totalLength = data.content ? data.content.join(' ').length : 0;
      if (totalLength > 300) {
        variant = 0;
      }
    }

    if (variant === 0) {
      this.renderClassicBulletPoints(slide, data);
    } else if (variant === 1) {
      this.renderSplitBulletPoints(slide, data);
    } else {
      this.renderCardBulletPoints(slide, data);
    }
  }

  private renderClassicBulletPoints(slide: any, data: Slide): void {
    // Text-only bullet points (no images)
    
    // Title (only if provided)
    if (data.title) {
      slide.addText(data.title, {
        x: 0.5,
        y: 0.5, 
        w: 9.0,
        h: 0.7, 
        fontSize: 32,
        bold: true,
        color: this.getContentTitleColor(),
        fontFace: this.activeThemeDef.fonts.head,
        valign: 'middle'
      });
      
      // Divider line under title
      slide.addShape(this.pptx.ShapeType.line, {
        x: 0.5,
        y: 1.3,
        w: 3.0,
        h: 0,
        line: { color: this.theme.accentColor.replace('#', ''), width: 2 }
      });
    }

    // Content
    if (data.content.length > 0) {
      const totalTextLength = data.content.join(' ').length;
      const fontSize = this.adaptFontSizeByCharCount(totalTextLength, 20, 10);
      const lineSpacing = fontSize >= 20 ? 32 : fontSize >= 18 ? 28 : 24;

      slide.addText(
        data.content.map(item => ({ text: item, options: { bullet: true } })),
        {
          x: 0.5,
          y: 1.8,
          w: 9.0,
          h: 4.5,
          fontSize,
          color: this.getContentTextColor(),
          bullet: { indent: 20, color: this.theme.accentColor.replace('#', '') },
          lineSpacing,
          valign: 'top'
        }
      );
    }
  }

  private renderSplitBulletPoints(slide: any, data: Slide): void {
    // Design Element: Colored sidebar for title
    slide.addShape(this.pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 3.5,
      h: '100%',
      fill: { color: this.theme.secondaryColor.replace('#', ''), transparency: 70 }
    });

    // Title on the left
    if (data.title) {
      // Adapt title font size based on length to prevent ugly word breaks
      let titleFontSize = 36;
      
      // Check for very long single words that might break in the narrow sidebar (width 2.8)
      const words = data.title.split(' ');
      const maxWordLength = Math.max(...words.map(w => w.length));
      
      // Aggressive resizing for long words
      if (maxWordLength > 7) titleFontSize = 32;
      if (maxWordLength > 9) titleFontSize = 28;
      if (maxWordLength > 11) titleFontSize = 24;
      if (maxWordLength > 13) titleFontSize = 22;
      
      // Also consider total length if it's very long
      if (data.title.length > 50) titleFontSize = Math.min(titleFontSize, 24);

      slide.addText(data.title, {
        x: 0.4,
        y: 1.5,
        w: 3.0,
        h: 5.0,
        fontSize: titleFontSize,
        bold: true,
        color: this.theme.primaryColor.replace('#', ''),
        fontFace: this.activeThemeDef.fonts.head,
        valign: 'top',
        align: 'right'
      });
    }

    // Content on the right
    if (data.content.length > 0) {
      const totalTextLength = data.content.join(' ').length;
      
      const bodyFont = this.activeThemeDef.fonts.body;
      const isSmall = this.isSmallFont(bodyFont);
      
      // Boost size for small fonts to ensure readability
      const baseSize = isSmall ? 28 : 22;
      const minSize = isSmall ? 20 : 14;

      const fontSize = this.adaptFontSizeByCharCount(totalTextLength, baseSize, minSize);
      const lineSpacing = fontSize >= 20 ? 32 : 24;

      slide.addText(
        data.content.map(item => ({ text: item, options: { bullet: true } })),
        {
          x: 4.0,
          y: 1.0,
          w: 5.5,
          h: 5.0,
          fontSize,
          color: this.theme.textColor.replace('#', ''),
          bullet: { indent: 20, color: this.theme.accentColor.replace('#', '') },
          lineSpacing,
          valign: 'middle'
        }
      );
    }
  }

  private renderCardBulletPoints(slide: any, data: Slide): void {
    // Design Element: Background shape
    slide.addShape(this.pptx.ShapeType.rect, {
      x: 0.5,
      y: 0.5,
      w: 9.0,
      h: 4.5,
      fill: { color: this.activeThemeDef.colors.background || 'FFFFFF' },
      line: { color: this.theme.secondaryColor.replace('#', ''), width: 1 },
      rectRadius: 0.2,
      shadow: { type: 'outer', blur: 5, offset: 2, color: '000000', opacity: 0.1 }
    });

    // Title centered at top
    if (data.title) {
      slide.addText(data.title, {
        x: 0.5,
        y: 0.8,
        w: 9.0,
        h: 0.7,
        fontSize: 32,
        bold: true,
        color: this.theme.primaryColor.replace('#', ''),
        fontFace: this.activeThemeDef.fonts.head,
        align: 'center'
      });
      
      // Divider line
      slide.addShape(this.pptx.ShapeType.line, {
        x: 3.0,
        y: 1.5,
        w: 4.0,
        h: 0,
        line: { color: this.theme.accentColor.replace('#', ''), width: 2 }
      });
    }

    // Content centered in the card
    if (data.content.length > 0) {
      const totalTextLength = data.content.join(' ').length;
      const fontSize = this.adaptFontSizeByCharCount(totalTextLength, 20, 10);
      const lineSpacing = fontSize >= 20 ? 32 : 24;

      slide.addText(
        data.content.map(item => ({ text: item, options: { bullet: true } })),
        {
          x: 1.5,
          y: 1.6,
          w: 7.0,
          h: 3.2,
          fontSize,
          color: this.theme.textColor.replace('#', ''),
          bullet: { indent: 20, color: this.theme.accentColor.replace('#', '') },
          lineSpacing,
          valign: 'top'
        }
      );
    }
  }

  private createTwoColumnSlide(slide: any, data: Slide): void {
    // Title (only if provided) - positioned higher above the line
    if (data.title) {
      slide.addText(data.title, {
        x: 0.5,
        y: 0.5,
        w: 9.0,
        h: 0.7,
        fontSize: 32,
        bold: true,
        color: this.theme.primaryColor.replace('#', ''),
        fontFace: this.activeThemeDef.fonts.head,
        valign: 'middle',
        align: 'center'
      });
    }

    // Check if content is in column1/column2 format
    const hasColumnStructure = data.content.some(item => 
      typeof item === 'object' && item !== null && 'column1' in item && 'column2' in item
    );

    let leftContent: string[] = [];
    let rightContent: string[] = [];

    if (hasColumnStructure) {
      // Extract column1 and column2 values separately
      data.content.forEach(item => {
        if (typeof item === 'object' && item !== null) {
          const obj = item as Record<string, any>;
          if ('column1' in obj) {
            const col1Text = String(obj.column1 || '').trim();
            if (col1Text) leftContent.push(col1Text);
          }
          if ('column2' in obj) {
            const col2Text = String(obj.column2 || '').trim();
            if (col2Text) rightContent.push(col2Text);
          }
        }
      });
    } else {
      // Defensive: ensure content array contains only strings, not objects
      const sanitizedContent = data.content.map(item => {
        if (typeof item === 'string') {
          return item;
        } else if (typeof item === 'object' && item !== null) {
          const obj = item as Record<string, any>;
          // Handle structured objects with title and points
          if ('title' in obj && 'points' in obj && Array.isArray(obj.points)) {
            const title = obj.title || '';
            const points = obj.points.join('\n');
            return title ? `${title}\n${points}` : points;
          } else if ('points' in obj && Array.isArray(obj.points)) {
            return obj.points.join('\n');
          }
          // Extract any text values from object
          const values = Object.values(obj).filter(v => typeof v === 'string' || typeof v === 'number');
          if (values.length > 0) {
            return values.join('\n');
          }
          // Last resort fallback
          return JSON.stringify(item, null, 2);
        } else {
          return String(item);
        }
      });

      const midpoint = Math.ceil(sanitizedContent.length / 2);
      leftContent = sanitizedContent.slice(0, midpoint);
      rightContent = sanitizedContent.slice(midpoint);
    }

    // Calculate consistent font size for both columns
    const leftLen = leftContent.join(' ').length;
    const rightLen = rightContent.join(' ').length;
    const totalLen = leftLen + rightLen;
    
    // Determine font size based on the denser column to ensure everything fits
    // More aggressive sizing for two-column layout due to limited space
    const leftFont = this.adaptFontSizeByCharCount(leftLen, 16, 9);
    const rightFont = this.adaptFontSizeByCharCount(rightLen, 16, 9);
    let sharedFontSize = Math.min(leftFont, rightFont);
    
    // Further reduce if total content is very long
    if (totalLen > 800) sharedFontSize = Math.min(sharedFontSize, 10);
    else if (totalLen > 600) sharedFontSize = Math.min(sharedFontSize, 12);
    
    const lineSpacing = sharedFontSize >= 14 ? 24 : 20;

    // Left Column
    if (leftContent.length > 0) {
      slide.addText(leftContent.join('\n\n'), {
        x: 0.8,
        y: 1.5,
        w: 4.0,
        h: 4.5,
        fontSize: sharedFontSize,
        color: this.theme.textColor.replace('#', ''),
        lineSpacing: lineSpacing,
        valign: 'top'
      });
    }

    // Right Column
    if (rightContent.length > 0) {
      slide.addText(rightContent.join('\n\n'), {
        x: 5.2,
        y: 1.5,
        w: 4.0,
        h: 4.5,
        fontSize: sharedFontSize,
        color: this.theme.textColor.replace('#', ''),
        lineSpacing: lineSpacing,
        valign: 'top'
      });
    }
    
    // Vertical Divider Line
    slide.addShape(this.pptx.ShapeType.line, {
      x: 5.0,
      y: 1.5,
      w: 0,
      h: 4.5,
      line: { color: 'E0E0E0', width: 1, dashType: 'dash' }
    });
  }

  private createQuoteSlide(slide: any, data: Slide): void {
    if (!data.content || data.content.length === 0 || !data.content[0]) return;
    const quoteText = data.content[0];
    const author = data.content.length > 1 ? data.content[1] : '';

    // Big Quotation Mark
    slide.addText('"', {
      x: 0.5,
      y: 0.5,
      w: 1.0,
      h: 1.0,
      fontSize: 120,
      color: 'FFFFFF', // Ensure contrast
      fontFace: this.activeThemeDef.fonts.head,
      transparency: 70 // Increased transparency for subtle effect
    });

    // Quote
    slide.addText(quoteText, {
      x: 1.5,
      y: 2.0,
      w: 7.0,
      h: 3.5,
      fontSize: 36,
      bold: true,
      color: 'FFFFFF',
      align: 'center',
      valign: 'middle',
      italic: true,
      fontFace: this.activeThemeDef.fonts.head
    });

    // Author
    if (author) {
      slide.addText(`— ${author}`, {
        x: 1.5,
        y: 4.5,
        w: 7.0,
        h: 0.6,
        fontSize: 20,
        color: 'FFFFFF', // Ensure contrast
        align: 'right'
      });
    }
  }

  private createBigNumberSlide(slide: any, data: Slide): void {
    // Title (only if provided)
    if (data.title) {
      slide.addText(data.title, {
        x: 0.5,
        y: 0.8,
        w: 9.0,
        h: 0.5,
        fontSize: 32,
        bold: true,
        color: 'FFFFFF', // Ensure contrast on dark master
        align: 'center'
      });
    }

    if (data.content.length > 0) {
      // If we have a numeric value and a separate unit/label, render unit larger and number smaller
      const valueText = data.content[0] ?? '';
      const unitText = data.content[1] ?? '';
      // Check if text contains a number and is short enough for 120pt font (max ~15 chars)
      const containsNumber = /\d/.test(valueText);
      const isShortEnough = valueText.trim().length <= 15;
      const canUseBigFont = containsNumber && isShortEnough;

      if (canUseBigFont && unitText) {
        // Big number (the actual metric) - large and prominent
        slide.addText(valueText, {
          x: 0.5,
          y: 1.5,
          w: 9.0,
          h: 2.5,
          fontSize: 120,
          bold: true,
          color: 'FFFFFF', // Ensure contrast on dark master
          align: 'center',
          valign: 'middle'
        });

        // Label/unit text - smaller, below the number (if provided)
        if (unitText) {
          slide.addText(unitText, {
            x: 0.5,
            y: 4.5,
            w: 9.0,
            h: 0.8,
            fontSize: 32,
            bold: false,
            color: 'FFFFFF',
            align: 'center',
            valign: 'top'
          });
        }

        // Optional description from content[1] (if no unitText) or content[2]
        const descIndex = unitText ? 2 : 1;
        if (data.content.length > descIndex && data.content[descIndex]) {
          slide.addText(data.content[descIndex], {
            x: 2.0,
            y: unitText ? 5.2 : 4.0,
            w: 6.0,
            h: 1.0,
            fontSize: 24,
            color: 'FFFFFF', // Ensure contrast on dark master
            align: 'center'
          });
        }
      } else {
        // Text doesn't contain a number or is too long for big font - use adaptive sizing
        const textLength = valueText.length;
        let fontSize = 48;
        if (textLength > 50) fontSize = 32;
        else if (textLength > 30) fontSize = 40;
        
        slide.addText(valueText, {
          x: 1.0,
          y: 2.5,
          w: 8.0,
          h: 2.0,
          fontSize,
          bold: true,
          color: 'FFFFFF',
          align: 'center',
          valign: 'middle'
        });

        // Optional description (content[1])
        if (data.content.length > 1 && data.content[1]) {
          slide.addText(data.content[1], {
            x: 2.0,
            y: 4.5,
            w: 6.0,
            h: 1.0,
            fontSize: 24,
            color: 'FFFFFF',
            align: 'center'
          });
        }
      }
    }
  }

  private createConclusionSlide(slide: any, data: Slide): void {
    // Title (only if provided)
    if (data.title) {
      slide.addText(data.title, {
        x: 0.5,
        y: 0.5,
        w: 9.0,
        h: 0.8,
        fontSize: 32,
        bold: true,
        color: 'FFFFFF',
        align: 'center'
      });
    }

    // Summary Points
    if (data.content.length > 0) {
      const totalTextLength = data.content.join(' ').length;
      const fontSize = this.adaptFontSizeByCharCount(totalTextLength, 22, 12);
      const lineSpacing = fontSize >= 22 ? 36 : fontSize >= 18 ? 30 : 24;

      slide.addText(
        data.content.map(item => ({ text: item, options: { bullet: true } })),
        {
          x: 2.0,
          y: 1.8,
          w: 6.0,
          h: 3.5,
          fontSize,
          color: 'FFFFFF',
          bullet: { indent: 20, color: 'FFFFFF' },
          lineSpacing,
          valign: 'top'
        }
      );
    }
  }

  private async createImageTextSlide(slide: any, data: Slide): Promise<void> {
    // Get image source (from imageData or imageIndex)
    // Note: This function is only called if imageSource exists (validated in createSlide)
    const imageSource = data.imageData || (data.useImage && data.imageIndex !== undefined && this.images[data.imageIndex]);
    
    if (!imageSource) {
      return;
    }
    
    // Validate image data format
    if (typeof imageSource !== 'string' || !imageSource.startsWith('data:image/')) {
      return;
    }
    
    // Title (only if provided) - positioned higher to avoid overlap with header decorations
    if (data.title) {
      slide.addText(data.title, {
        x: 0.5,
        y: 0.3,
        w: 9.0,
        h: 0.7,
        fontSize: 32,
        bold: true,
        color: this.theme.primaryColor.replace('#', ''),
        fontFace: this.activeThemeDef.fonts.head
      });
    }

    try {
      await this.addStyledImage(slide, imageSource, 0.8, 1.5, 4.5, 3.5, {
        shadow: true,
        rounded: false
      });
    } catch (error) {
      // Continue to add text content
    }

    // Text Content
    if (data.content.length > 0) {
      const totalTextLength = data.content.join(' ').length;
      const fontSize = this.adaptFontSizeByCharCount(totalTextLength, 18, 10);
      const lineSpacing = fontSize >= 18 ? 28 : 24;

      slide.addText(
        data.content.map(item => ({ text: item, options: { bullet: true } })),
        {
          x: 5.6,
          y: 1.8,
          w: 3.8,
          h: 3.2,
          fontSize,
          color: this.theme.textColor.replace('#', ''),
          bullet: { indent: 15, color: this.theme.accentColor.replace('#', '') },
          lineSpacing,
          valign: 'top'
        }
      );
    }
  }

  private async createImageFullSlide(slide: any, data: Slide): Promise<void> {
    // Get image source (from imageData or imageIndex)
    const imageSource = data.imageData || (data.useImage && data.imageIndex !== undefined && this.images[data.imageIndex]);
    
    if (!imageSource) {
      return;
    }
    
    // Validate image data format
    if (typeof imageSource !== 'string' || !imageSource.startsWith('data:image/')) {
      return;
    }
    
    // Add image with 'contain' sizing to preserve aspect ratio (no cropping or distortion)
    // The image will be centered and scaled to fit within the slide while maintaining its original proportions
    try {
      slide.addImage({
        data: imageSource,
        x: 0,
        y: 0,
        w: '100%',
        h: '100%',
        sizing: { type: 'contain', w: '100%', h: '100%' }
      });
    } catch (error) {
      // Image failed completely, continue to add text
    }

    // Dark overlay at bottom for text
    slide.addShape(this.pptx.ShapeType.rect, {
      x: 0,
      y: 4.0,
      w: '100%',
      h: 1.6,
      fill: { color: '000000', transparency: 40 }
    });

    // Title overlay
    if (data.title) {
      slide.addText(data.title, {
        x: 0.5,
        y: 4.5,
        w: 9.0,
        h: 1.0,
        fontSize: 36,
        bold: true,
        color: 'FFFFFF',
        align: 'center',
        valign: 'middle',
        shadow: { type: 'outer', blur: 5, offset: 2, color: '000000' }
      });
    }
  }

  private createQuestionsSlide(slide: any, data: Slide): void {
    if (data.title) {
      slide.addText(data.title, {
        x: 0.5,
        y: 2.0,
        w: 9.0,
        h: 1.0,
        fontSize: 32,
        bold: true,
        color: this.theme.primaryColor.replace('#', ''),
        align: 'center',
        valign: 'middle'
      });
    }

    if (data.content.length > 0) {
      const totalTextLength = data.content.join(' ').length;
      const fontSize = this.adaptFontSizeByCharCount(totalTextLength, 20, 12);
      const lineSpacing = fontSize >= 20 ? 28 : 24;

      slide.addText(data.content.join('\n'), {
        x: 2.0,
        y: 3.8,
        w: 6.0,
        h: 1.5,
        fontSize,
        color: this.theme.textColor.replace('#', ''),
        align: 'center',
        lineSpacing
      });
    }
  }
}
