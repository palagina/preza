// PowerPoint Generator using PptxGenJS
import PptxGenJS from 'pptxgenjs';
import type { PresentationData, Slide, PresentationTheme } from '../types';
import { THEMES, ThemeDefinition, ThemeColor } from './themes';
import i18n from '../i18n/config';

export class PowerPointGenerator {
  private pptx: PptxGenJS;
  private theme: PresentationTheme;
  private images: string[] = [];
  private activeThemeDef: ThemeDefinition;
  private slideIndex = 0;
  private totalSlides = 0;
  private currentSlideUsesDarkMaster = false;
  private recentSlideTypes: boolean[] = []; // Track recent slides: true = dark, false = light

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

  /**
   * Apply master slide decorative objects to a slide
   * PptxGenJS doesn't automatically apply the objects array from master definitions,
   * so we manually add each decorative element
   */
  private applyMasterObjects(slide: any, objects: any[]): void {
    if (!objects || objects.length === 0) return;
    
    for (const obj of objects) {
      if ('rect' in obj) {
        slide.addShape(this.pptx.ShapeType.rect, obj.rect);
      } else if ('ellipse' in obj) {
        slide.addShape(this.pptx.ShapeType.ellipse, obj.ellipse);
      } else if ('line' in obj) {
        slide.addShape(this.pptx.ShapeType.line, obj.line);
      }
    }
  }

  async generatePresentation(
    data: PresentationData,
    _theme: PresentationTheme,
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
    this.totalSlides = data.slides.length;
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

    // Sanitize content: handle cases where Gemini returns JSON strings instead of proper arrays
    if (slideData.content && Array.isArray(slideData.content)) {
      slideData.content = slideData.content.flatMap(item => {
        if (typeof item === 'string') {
          // Check if item is a JSON string
          if ((item.trim().startsWith('{') && item.trim().endsWith('}')) || 
              (item.trim().startsWith('[') && item.trim().endsWith(']'))) {
            try {
              const parsed = JSON.parse(item);
              // Extract items array if present
              if (parsed && typeof parsed === 'object' && 'items' in parsed && Array.isArray(parsed.items)) {
                return parsed.items.map(String);
              }
              // If it's an array, return it
              if (Array.isArray(parsed)) {
                return parsed.map(String);
              }
              // Otherwise return the original string
              return item;
            } catch {
              // Not valid JSON, return as-is
              return item;
            }
          }
          return item;
        }
        // Handle objects with items property
        if (item && typeof item === 'object' && 'items' in item && Array.isArray((item as any).items)) {
          return (item as any).items.map(String);
        }
        return String(item);
      });
    }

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

    // Select Master based on layout with alternation rule: max 2 consecutive dark or light slides
    let useDarkForContent = false;
    
    // Determine if we should use dark master for content slides (all non-special layouts)
    // Special layouts with fixed masters: title_slide, quote, big_number, conclusion, image_full
    const isContentSlide = !['title_slide', 'quote', 'big_number', 'conclusion', 'image_full'].includes(slideData.layout);
    
    if (isContentSlide) {
      // First content slide after title must always be light
      if (this.recentSlideTypes.length === 1) {
        useDarkForContent = false;
      }
      // Check if last 2 slides were the same type to enforce alternation
      else if (this.recentSlideTypes.length >= 2) {
        const last = this.recentSlideTypes[this.recentSlideTypes.length - 1];
        const secondLast = this.recentSlideTypes[this.recentSlideTypes.length - 2];
        
        if (last === secondLast) {
          // Force alternation: if last 2 were same, use opposite
          useDarkForContent = !last;
        } else {
          // Free choice with 40% dark preference
          useDarkForContent = Math.random() < 0.4;
        }
      } else {
        // Not enough history, use 40% dark preference
        useDarkForContent = Math.random() < 0.4;
      }
    }
    
    // Get theme colors for master object generation
    const themeColors: ThemeColor = {
      primary: this.activeThemeDef.colors.primary,
      secondary: this.activeThemeDef.colors.secondary,
      accent: this.activeThemeDef.colors.accent,
      text: this.activeThemeDef.colors.text,
      background: this.activeThemeDef.colors.background,
      highlight: this.activeThemeDef.colors.highlight
    };
    
    let masterObjects: any[] = [];
    
    switch (slideData.layout) {
      case 'title_slide':
        slide = this.pptx.addSlide({ masterName: 'MASTER_TITLE' });
        masterObjects = this.activeThemeDef.masters.title(themeColors).objects || [];
        this.applyMasterObjects(slide, masterObjects);
        this.currentSlideUsesDarkMaster = true; // Title slides have dark backgrounds
        this.recentSlideTypes.push(true); // Track as dark
        this.createTitleSlide(slide, slideData);
        break;
      case 'quote':
      case 'big_number':
      case 'conclusion':
      case 'image_full':
        slide = this.pptx.addSlide({ masterName: 'MASTER_DARK' });
        masterObjects = this.activeThemeDef.masters.dark(themeColors).objects || [];
        this.applyMasterObjects(slide, masterObjects);
        this.currentSlideUsesDarkMaster = true;
        this.recentSlideTypes.push(true); // Track as dark
        break;
      default:
        if (useDarkForContent) {
          slide = this.pptx.addSlide({ masterName: 'MASTER_DARK' });
          masterObjects = this.activeThemeDef.masters.dark(themeColors).objects || [];
          this.currentSlideUsesDarkMaster = true;
          this.recentSlideTypes.push(true); // Track as dark
        } else {
          slide = this.pptx.addSlide({ masterName: 'MASTER_CONTENT' });
          masterObjects = this.activeThemeDef.masters.content(themeColors).objects || [];
          this.currentSlideUsesDarkMaster = false;
          this.recentSlideTypes.push(false); // Track as light
        }
        this.applyMasterObjects(slide, masterObjects);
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

    // Add footer with Chrome Store link on first and last slides
    const isFirstSlide = this.slideIndex === 0;
    const isLastSlide = this.slideIndex === this.totalSlides - 1;
    
    if (isFirstSlide || isLastSlide) {
      const footerColor = this.currentSlideUsesDarkMaster ? 'CCCCCC' : '999999';
      // Use translated footer text from i18n
      const footerText = i18n.t('appCredit');
      
      slide.addText(footerText, {
        x: 0.3,
        y: 5.2,
        w: 5.0,
        h: 0.35,
        fontSize: 10,
        color: footerColor,
        align: 'left',
        valign: 'bottom',
        italic: true,
        hyperlink: {
          url: 'https://chrome.google.com/webstore/search/Preza'
        }
      });
    }
  }

  private createTitleSlide(slide: any, data: Slide): void {
    const titleColor = this.activeThemeDef.titleTextColor;
    
    // Title - centered and prominent
    if (data.title) {
      const titleFontSize = data.title.length > 20 ? 52 : 60;
      slide.addText(data.title, {
        x: 1.0,
        y: 2.0,
        w: 8.0,
        h: 2.0,
        fontSize: titleFontSize,
        bold: true,
        color: titleColor,
        align: 'center',
        valign: 'middle',
        fontFace: this.activeThemeDef.fonts.head,
        shadow: { type: 'outer', blur: 4, offset: 2, color: '000000', opacity: 0.4 }
      });
    }

    // Subtitle - below title
    if (data.content && data.content.length > 0 && data.content[0]) {
      slide.addText(data.content[0], {
        x: 1.0,
        y: 4.2,
        w: 8.0,
        h: 1.0,
        fontSize: 24,
        color: this.activeThemeDef.titleTextColor,
        align: 'center',
        valign: 'top'
      });
    }

    // Add theme name label in development mode
    if ((this as any).isDevelopment && this.activeThemeDef) {
      slide.addText(`Theme: ${this.activeThemeDef.name}`, {
        x: 0.3,
        y: 0.5,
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

  /**
   * Get appropriate title color for content slides based on background brightness
   * Dark backgrounds (elegant, etc.) need light text, light backgrounds need dark text
   */
  private getContentTitleColor(): string {
    // Always use white text on dark master slides
    if (this.currentSlideUsesDarkMaster) {
      return 'FFFFFF';
    }
    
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
    // Always use white text on dark master slides
    if (this.currentSlideUsesDarkMaster) {
      return 'FFFFFF';
    }
    
    const bgColor = this.activeThemeDef.colors.background;
    const isDarkBg = this.isColorDark(bgColor);
    if (isDarkBg) {
      return 'FFFFFF';
    }
    return this.theme.textColor.replace('#', '');
  }

  /**
   * Get accent color for left column in two-column slides
   */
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
        h: 1.0, 
        fontSize: 32,
        bold: true,
        color: this.getContentTitleColor(),
        fontFace: this.activeThemeDef.fonts.head,
        valign: 'middle'
      });
      
      // Left aligned underline
      slide.addShape(this.pptx.ShapeType.line, {
        x: 0.7,
        y: 1.6,
        w: 3.0,
        h: 0,
        line: { color: this.theme.accentColor.replace('#', ''), width: 3 }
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
          y: 2.0,
          w: 9.0,
          h: 4.3,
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
      fill: { color: this.theme.secondaryColor.replace('#', ''), transparency: 90 }
    });

    // Right side background with accent color
    slide.addShape(this.pptx.ShapeType.rect, {
      x: 3.5,
      y: 0,
      w: 6.5,
      h: '100%',
      fill: { color: this.theme.accentColor.replace('#', ''), transparency: 85 },
      line: { type: 'none' }
    });

    // Title on the left
    if (data.title) {

      slide.addText(data.title, {
        x: 0.2,
        y: 1.0,
        w: 3.3,
        h: 1.5,
        fontSize: 32,
        bold: true,
        color: this.getContentTitleColor(),
        fontFace: this.activeThemeDef.fonts.head,
        valign: 'top',
        align: 'center'
      });
      
      // Left-aligned underline (matches left sidebar position)
      slide.addShape(this.pptx.ShapeType.line, {
        x: 0.5,
        y: 3.0,
        w: 2.7,
        h: 0,
        line: { color: this.theme.accentColor.replace('#', ''), width: 2 }
      });
    }

    // Content on the right - same text color as all other slides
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
          h: 4.0,
          fontSize,
          color: this.getContentTextColor(),
          bullet: { indent: 20, color: this.theme.accentColor.replace('#', '') },
          lineSpacing,
          valign: 'top'
        }
      );
    }
  }

  private renderCardBulletPoints(slide: any, data: Slide): void {
    // Design Element: Background shape with accent color (no border)
    slide.addShape(this.pptx.ShapeType.rect, {
      x: 0.5,
      y: 0.5,
      w: 9.0,
      h: 4.5,
      fill: { color: this.theme.accentColor.replace('#', ''), transparency: 85 },
      line: { type: 'none' },
      rectRadius: 0.2,
      shadow: { type: 'outer', blur: 15, offset: 1, color: '000000', opacity: 0.03 }
    });

    // Determine text color based on master type
    const titleColor = this.currentSlideUsesDarkMaster ? 'FFFFFF' : this.theme.primaryColor.replace('#', '');
    const contentColor = this.currentSlideUsesDarkMaster ? 'FFFFFF' : this.theme.textColor.replace('#', '');

    // Title centered at top
    if (data.title) {
      slide.addText(data.title, {
        x: 0.5,
        y: 0.7,
        w: 9.0,
        h: 1.0,
        fontSize: 32,
        bold: true,
        color: titleColor,
        fontFace: this.activeThemeDef.fonts.head,
        align: 'center'
      });
      
      // Centered underline
      slide.addShape(this.pptx.ShapeType.line, {
        x: 3.5,
        y: 1.7,
        w: 3.0,
        h: 0,
        line: { color: this.theme.accentColor.replace('#', ''), width: 3 }
      });
    }

    // Content centered in the card
    if (data.content.length > 0) {
      const totalTextLength = data.content.join(' ').length;
      const fontSize = this.adaptFontSizeByCharCount(totalTextLength, 20, 10);
      // Reduce line spacing for long content to fit more compactly
      let lineSpacing = fontSize >= 20 ? 32 : 24;
      if (totalTextLength > 200) {
        lineSpacing = 20; // Remove extra lines between bullet points
      }

      slide.addText(
        data.content.map(item => ({ text: item, options: { bullet: true } })),
        {
          x: 1.5,
          y: 2.0,
          w: 7.0,
          h: 2.7,
          fontSize,
          color: contentColor,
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
        h: 1.0,
        fontSize: 32,
        bold: true,
        color: this.getContentTitleColor(),
        fontFace: this.activeThemeDef.fonts.head,
        valign: 'middle',
        align: 'center'
      });
      
      // Centered divider line under title
      slide.addShape(this.pptx.ShapeType.line, {
        x: 3.5,
        y: 1.5,
        w: 3.0,
        h: 0,
        line: { color: this.theme.accentColor.replace('#', ''), width: 2 }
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

    // Vertical Divider Line
    slide.addShape(this.pptx.ShapeType.line, {
      x: 5.0,
      y: 2.0,
      w: 0,
      h: 4.3,
      line: { color: 'E0E0E0', width: 1, dashType: 'dash' }
    });

    // Left Column
    if (leftContent.length > 0) {
      slide.addText(leftContent.join('\n\n'), {
        x: 0.8,
        y: 2.0,
        w: 4.0,
        h: 4.3,
        fontSize: sharedFontSize,
        color: this.getContentTextColor(),
        lineSpacing: lineSpacing,
        valign: 'top'
      });
    }

    // Right Column
    if (rightContent.length > 0) {
      slide.addText(rightContent.join('\n\n'), {
        x: 5.2,
        y: 2.0,
        w: 4.0,
        h: 4.3,
        fontSize: sharedFontSize,
        color: this.getContentTextColor(),
        lineSpacing: lineSpacing,
        valign: 'top'
      });
    }
    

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
        h: 1.0,
        fontSize: 32,
        bold: true,
        color: 'FFFFFF',
        align: 'center'
      });
      
      // Centered underline
      slide.addShape(this.pptx.ShapeType.line, {
        x: 3.5,
        y: 1.6,
        w: 3.0,
        h: 0,
        line: { color: this.theme.accentColor.replace('#', ''), width: 2 }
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
          y: 2.0,
          w: 6.0,
          h: 3.3,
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
        h: 1.0,
        fontSize: 32,
        bold: true,
        color: this.getContentTitleColor(),
        fontFace: this.activeThemeDef.fonts.head
      });
      
      // Left-aligned underline (matches left-aligned title)
      slide.addShape(this.pptx.ShapeType.line, {
        x: 0.5,
        y: 1.4,
        w: 3.0,
        h: 0,
        line: { color: this.theme.accentColor.replace('#', ''), width: 2 }
      });
    }

    try {
      await this.addStyledImage(slide, imageSource, 0.8, 1.7, 4.5, 3.5, {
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
          y: 2.0,
          w: 3.8,
          h: 3.0,
          fontSize,
          color: this.getContentTextColor(),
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
        color: this.getContentTitleColor(),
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
        color: this.getContentTextColor(),
        align: 'center',
        lineSpacing
      });
    }
  }
}
