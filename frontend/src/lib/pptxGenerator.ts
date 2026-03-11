// PowerPoint Generator using PptxGenJS
import PptxGenJS from 'pptxgenjs';
import type { PresentationData, Slide } from '../types';
import { getTheme } from '../themes';
import type { ThemeConfig, LayoutDefinition } from '../themes';
import i18n from '../i18n/config';
import { BotanicalBackgroundManager } from './backgrounds/BotanicalBackgroundManager';
import { CorporateBackgroundManager } from './backgrounds/CorporateBackgroundManager';
import { NotesBackgroundManager } from './backgrounds/NotesBackgroundManager';
import { CoffeeBreakBackgroundManager } from './backgrounds/CoffeeBreakBackgroundManager';
import { EvergreenBackgroundManager } from './backgrounds/EvergreenBackgroundManager';
import { getRotatedBackground } from './backgrounds/ThemeBackgroundRouter';
import { NotesThemeHelper } from './themes/NotesThemeHelper';

export class PowerPointGenerator {
  private pptx: PptxGenJS;
  private themeConfig: ThemeConfig;
  private images: string[] = [];
  private slideIndex = 0;
  private totalSlides = 0;
  private botanicalBgManager: BotanicalBackgroundManager;
  private corporateBgManager: CorporateBackgroundManager;
  private notesBgManager: NotesBackgroundManager;
  private coffeeBreakBgManager: CoffeeBreakBackgroundManager;
  private evergreenBgManager: EvergreenBackgroundManager;

  constructor() {
    this.pptx = new PptxGenJS();
    // Default theme - will be overridden in generatePresentation
    this.themeConfig = getTheme('botanical');
    this.botanicalBgManager = new BotanicalBackgroundManager();
    this.corporateBgManager = new CorporateBackgroundManager();
    this.notesBgManager = new NotesBackgroundManager();
    this.coffeeBreakBgManager = new CoffeeBreakBackgroundManager();
    this.evergreenBgManager = new EvergreenBackgroundManager();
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
      headFontFace: this.themeConfig.fonts.head, 
      bodyFontFace: this.themeConfig.fonts.body 
    };
  }



  /**
   * Add an image with aspect ratio preservation
   */
  private async addStyledImage(
    slide: PptxGenJS.Slide,
    imageData: string,
    x: number,
    y: number,
    w: number,
    h: number,
    options: { shadow?: boolean; border?: boolean; rounded?: boolean } = {}
  ): Promise<void> {
    const { rounded = true } = options;

    // Load image to get intrinsic dimensions so we can preserve aspect ratio
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Image load error'));
      i.src = imageData;
    }).catch(() => null as any);

    // Fallback: if we couldn't load, just insert into the box using contain
    if (!img) {
      slide.addImage({
        data: imageData,
        x,
        y,
        w,
        h,
        rounding: rounded,
        sizing: { type: 'contain' }
      });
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

    // Add the image at computed size (preserves aspect ratio)
    slide.addImage({
      data: imageData,
      x: offsetX,
      y: offsetY,
      w: drawW,
      h: drawH,
      rounding: rounded
    });
  }

  async generatePresentation(
    data: PresentationData,
    themeId: string,
    images: string[] = []
  ): Promise<{ fileName: string; blob: Blob }> {
    // Load theme configuration
    this.themeConfig = getTheme(themeId);
    
    // Reset background managers for new presentation
    if (this.themeConfig.id === 'botanical') {
      this.botanicalBgManager.reset();
    } else if (this.themeConfig.id === 'corporate') {
      this.corporateBgManager.reset();
    } else if (this.themeConfig.id === 'notes') {
      this.notesBgManager.reset();
    } else if (this.themeConfig.id === 'coffeeBreak') {
      this.coffeeBreakBgManager.reset();
    } else if (this.themeConfig.id === 'evergreen') {
      this.evergreenBgManager.reset();
    }
    
    this.setupDefaults();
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

    // Fallback image layouts to bullet_points if no image is available
    if (slideData.layout === 'image_full' || slideData.layout === 'image_text') {
      const imageSource = slideData.imageData || (slideData.useImage && slideData.imageIndex !== undefined && this.images[slideData.imageIndex]);
      const hasValidImage = imageSource && typeof imageSource === 'string' && imageSource.startsWith('data:image/');
      
      if (!hasValidImage) {
        slideData.layout = 'bullet_points';
      }
    }

    // Fallback for empty or sparse two_column slides
    if (slideData.layout === 'two_column') {
      if (!slideData.content || slideData.content.length === 0) {
        slideData.layout = 'title_slide';
      } else if (slideData.content.length === 1) {
        slideData.layout = 'bullet_points';
      }
    }

    // Create slide and apply background from layout definition
    const slide = this.pptx.addSlide();
    let layout = this.themeConfig.layouts[slideData.layout];
    
    // Rotate backgrounds based on theme and layout
    const rotatedBackground = getRotatedBackground(
      this.themeConfig.id,
      slideData.layout,
      this.botanicalBgManager,
      this.corporateBgManager,
      this.notesBgManager,
      this.coffeeBreakBgManager,
      this.evergreenBgManager
    );
    
    if (rotatedBackground) {
      layout = { ...layout, background: rotatedBackground };
    }
    
    // Apply background (PNG image or solid color)
    if (layout.background.startsWith('/') || layout.background.startsWith('http')) {
      // Background is an image path
      try {
        slide.addImage({
          path: layout.background,
          x: 0,
          y: 0,
          w: '100%',
          h: '100%',
          sizing: { type: 'cover', w: '100%', h: '100%' }
        });
      } catch (error) {
        // Fallback to solid color if image fails
        slide.background = { color: 'FFFFFF' };
      }
    } else {
      // Background is a hex color
      slide.background = { color: layout.background };
    }

    // Route to specific layout handler with layout config
    switch (slideData.layout) {
      case 'title_slide':
        this.createTitleSlide(slide, slideData, layout);
        break;
      case 'bullet_points':
        this.createBulletPointsSlide(slide, slideData, layout);
        break;
      case 'bullet_points_half':
        this.createBulletPointsSlide(slide, slideData, layout);
        break;
      case 'two_column':
        this.createTwoColumnSlide(slide, slideData, layout);
        break;
      case 'quote':
        this.createQuoteSlide(slide, slideData, layout);
        break;
      case 'big_number':
        this.createBigNumberSlide(slide, slideData, layout);
        break;
      case 'conclusion':
        this.createConclusionSlide(slide, slideData, layout);
        break;
      case 'image_text':
        await this.createImageTextSlide(slide, slideData, layout);
        break;
      case 'image_full':
        await this.createImageFullSlide(slide, slideData, layout);
        break;
      case 'questions':
        this.createQuestionsSlide(slide, slideData, layout);
        break;
      default:
        this.createBulletPointsSlide(slide, slideData, layout);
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
      const footerText = i18n.t('appCredit');
      slide.addText(footerText, {
        x: 0.1,
        y: 5.4,
        w: 4.0,
        h: 0.2,
        fontSize: 8,
        color: layout.titleColor,
        align: 'left',
        valign: 'bottom',
        italic: true,
        hyperlink: {
          url: 'https://chrome.google.com/webstore/search/Preza'
        }
      });
    }
  }

  private createTitleSlide(slide: PptxGenJS.Slide, data: Slide, layout: LayoutDefinition): void {
    // Title - use layout positioning
    if (data.title) {
      slide.addText(data.title.toUpperCase(), {
        x: layout.titleX,
        y: layout.titleY,
        w: layout.titleW,
        h: layout.titleH,
        fontSize: layout.titleSize,
        bold: layout.titleBold !== false,
        color: NotesThemeHelper.getTitleColor(this.themeConfig.id, layout),
        align: layout.titleAlign || 'center',
        valign: 'middle',
        fontFace: this.themeConfig.fonts.head
      });
    }

    // Subtitle - use content positioning
    if (data.content && data.content.length > 0 && data.content[0]) {
      slide.addText(data.content[0].toUpperCase(), {
        x: layout.contentX,
        y: layout.contentY,
        w: layout.contentW,
        h: layout.contentH,
        fontSize: layout.contentSize,
        color: NotesThemeHelper.getContentColor(this.themeConfig.id, layout),
        align: layout.contentAlign || 'center',
        valign: 'top',
        fontFace: this.themeConfig.fonts.body
      });
    }
  }

  private createBulletPointsSlide(slide: PptxGenJS.Slide, data: Slide, layout: LayoutDefinition): void {
    // Title
    if (data.title) {
      slide.addText(data.title.toUpperCase(), {
        x: layout.titleX,
        y: layout.titleY,
        w: layout.titleW,
        h: layout.titleH,
        fontSize: layout.titleSize,
        bold: layout.titleBold !== false,
        color: NotesThemeHelper.getTitleColor(this.themeConfig.id, layout),
        align: layout.titleAlign || 'left',
        fontFace: this.themeConfig.fonts.head,
        valign: 'middle'
      });
    }

    // Content - bullet points or paragraphs
    if (data.content.length > 0) {
      // Calculate total character count for dynamic font sizing
      const totalChars = data.content.reduce((acc, item) => acc + item.length, 0);
      
      // Use theme-defined smaller font if content exceeds threshold
      let fontSize = layout.contentSize;
      if (layout.contentSizeSmall && layout.contentLengthThreshold && totalChars > layout.contentLengthThreshold) {
        fontSize = layout.contentSizeSmall;
      }
      
      // Use theme-defined line spacing if available, otherwise use default
      let lineSpacing: number;
      if (layout.lineSpacingTight !== undefined && layout.lineSpacingNormal !== undefined) {
        lineSpacing = fontSize >= 14 ? layout.lineSpacingTight : layout.lineSpacingNormal;
      } else {
        // Default line spacing for themes without custom values
        lineSpacing = fontSize >= 18 ? 28 : fontSize >= 14 ? 26 : 24;
      }

      // Decide whether to use bullets or paragraphs based on content characteristics
      const avgLength = data.content.reduce((acc, item) => acc + item.length, 0) / data.content.length;
      const useParagraphs = data.content.length <= 2 && avgLength > 100;

      if (useParagraphs) {
        // Paragraph style (no bullets)
        slide.addText(
          data.content.join('\n\n'),
          {
            x: layout.contentX,
            y: layout.contentY,
            w: layout.contentW,
            h: layout.contentH,
            fontSize,
            color: NotesThemeHelper.getContentColor(this.themeConfig.id, layout),
            lineSpacing,
            valign: 'top',
            fontFace: this.themeConfig.fonts.body
          }
        );
      } else {
        // Bullet style with creative bullet character
        // Rotate through botanical symbols: ✿ (flower), ❀ (blossom), ◆ (diamond), → (arrow)
        const bulletSymbols = ['273F', '2740', '25C6', '2192']; // Unicode codes
        const bulletCode = bulletSymbols[this.slideIndex % bulletSymbols.length];
        
        slide.addText(
          data.content.map(item => ({ text: item, options: { bullet: { code: bulletCode } } })),
          {
            x: layout.contentX,
            y: layout.contentY,
            w: layout.contentW,
            h: layout.contentH,
            fontSize,
            color: NotesThemeHelper.getContentColor(this.themeConfig.id, layout),
            bullet: { indent: 20, color: '6D7738' },
            lineSpacing,
            valign: 'top',
            fontFace: this.themeConfig.fonts.body
          }
        );
      }
    }
  }

  private createTwoColumnSlide(slide: PptxGenJS.Slide, data: Slide, layout: LayoutDefinition): void {
    // Title
    if (data.title) {
      slide.addText(data.title.toUpperCase(), {
        x: layout.titleX,
        y: layout.titleY,
        w: layout.titleW,
        h: layout.titleH,
        fontSize: layout.titleSize,
        bold: layout.titleBold !== false,
        color: layout.titleColor,
        fontFace: this.themeConfig.fonts.head,
        valign: 'middle',
        align: layout.titleAlign || 'center'
      });
    }

    // Parse content items if they're JSON strings
    const parsedContent = data.content.map(item => {
      if (typeof item === 'string') {
        // Try to parse as JSON if it looks like an object
        if (item.trim().startsWith('{') && item.trim().endsWith('}')) {
          try {
            return JSON.parse(item);
          } catch {
            return item;
          }
        }
        return item;
      }
      return item;
    });

    // Check if content is in column1/column2 format
    const hasColumnStructure = parsedContent.some(item => 
      typeof item === 'object' && item !== null && 'column1' in item && 'column2' in item
    );

    let leftContent: string[] = [];
    let rightContent: string[] = [];

    if (hasColumnStructure) {
      // Extract column1 and column2 values separately
      parsedContent.forEach(item => {
        if (typeof item === 'object' && item !== null) {
          const obj = item as Record<string, any>;
          if ('column1' in obj) {
            const col1Value = obj.column1;
            // Handle arrays in column1
            if (Array.isArray(col1Value)) {
              leftContent.push(...col1Value.map(v => String(v).trim()).filter(v => v));
            } else {
              const col1Text = String(col1Value || '').trim();
              if (col1Text) leftContent.push(col1Text);
            }
          }
          if ('column2' in obj) {
            const col2Value = obj.column2;
            // Handle arrays in column2
            if (Array.isArray(col2Value)) {
              rightContent.push(...col2Value.map(v => String(v).trim()).filter(v => v));
            } else {
              const col2Text = String(col2Value || '').trim();
              if (col2Text) rightContent.push(col2Text);
            }
          }
        }
      });
    } else {
      // Defensive: ensure content array contains only strings, not objects
      const sanitizedContent = parsedContent.map(item => {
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
          // Fallback to empty string instead of JSON
          return '';
        } else {
          return String(item);
        }
      }).filter(item => item.length > 0);

      const midpoint = Math.ceil(sanitizedContent.length / 2);
      leftContent = sanitizedContent.slice(0, midpoint);
      rightContent = sanitizedContent.slice(midpoint);
    }

    // Calculate consistent font size for both columns
    // Use smaller font if item count exceeds threshold OR if any column character count exceeds threshold
    const totalItems = leftContent.length + rightContent.length;
    const leftCharCount = leftContent.reduce((sum, text) => sum + text.length, 0);
    const rightCharCount = rightContent.reduce((sum, text) => sum + text.length, 0);
    const maxColumnCharCount = Math.max(leftCharCount, rightCharCount);
    
    let sharedFontSize = layout.contentSize;
    if (layout.contentSizeSmall && layout.contentCountThreshold && totalItems > layout.contentCountThreshold) {
      sharedFontSize = layout.contentSizeSmall;
    } else if (layout.contentSizeSmall && layout.contentLengthThreshold && maxColumnCharCount > layout.contentLengthThreshold) {
      sharedFontSize = layout.contentSizeSmall;
    }
    const lineSpacing = sharedFontSize >= 18 ? 24 : 20;

    // Calculate column positioning from layout config with defaults
    // Prefer leftColumn* properties for two-column layouts, fall back to content*
    const leftColumnX = layout.leftColumnX ?? layout.contentX;
    const leftColumnY = layout.leftColumnY ?? layout.contentY;
    const leftColumnWidth = layout.leftColumnW ?? layout.contentW;
    const leftColumnHeight = layout.leftColumnH ?? layout.contentH;
    const rightColumnX = layout.rightColumnX ?? 5.5;  // Default: right side
    const rightColumnWidth = layout.rightColumnW ?? 3.5;  // Default: narrower
    const dividerX = layout.dividerX ?? 5.0;  // Default: center
    const isCorporate = this.themeConfig.id === 'corporate';
    const isNotes = this.themeConfig.id === 'notes';
    const isEvergreen = this.themeConfig.id === 'evergreen';

    // Left Column
    if (leftContent.length > 0) {
      slide.addText(leftContent.join('\n\n'), {
        x: leftColumnX,
        y: leftColumnY,
        w: leftColumnWidth,
        h: leftColumnHeight,
        fontSize: sharedFontSize,
        color: NotesThemeHelper.getContentColor(this.themeConfig.id, layout),
        lineSpacing: lineSpacing,
        valign: 'top',
        fontFace: this.themeConfig.fonts.body
      });
    }

    // Add divider line for corporate and notes themes
    if (isCorporate) {
      slide.addShape('line', {
        x: dividerX,
        y: leftColumnY,
        w: 0,
        h: leftColumnHeight,
        line: { color: 'FFFFFF', width: 1, dashType: 'solid' }
      });
    } else if (isNotes) {
      // Notes theme: green divider for light bg, white for dark bg
      const dividerColor = layout.background.includes('_dark') ? 'FFFFFF' : '557d47';
      slide.addShape('line', {
        x: dividerX,
        y: leftColumnY,
        w: 0,
        h: leftColumnHeight,
        line: { color: dividerColor, width: 2, dashType: 'solid' }
      });
    } else if (isEvergreen) {
      // Evergreen theme: peach divider
      slide.addShape('line', {
        x: dividerX,
        y: leftColumnY - 0.15,
        w: 0,
        h: leftColumnHeight,
        line: { color: 'EACAB9', width: 1, dashType: 'solid' }
      });
    }

    // Right Column
    if (rightContent.length > 0) {
      slide.addText(rightContent.join('\n\n'), {
        x: rightColumnX,
        y: leftColumnY,
        w: rightColumnWidth,
        h: leftColumnHeight,
        fontSize: sharedFontSize,
        color: NotesThemeHelper.getContentColor(this.themeConfig.id, layout),
        lineSpacing: lineSpacing,
        valign: 'top',
        fontFace: this.themeConfig.fonts.body
      });
    }
  }

  private createQuoteSlide(slide: PptxGenJS.Slide, data: Slide, layout: LayoutDefinition): void {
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
      color: NotesThemeHelper.getTitleColor(this.themeConfig.id, layout),
      fontFace: this.themeConfig.fonts.head,
      transparency: 70
    });

    // Quote - use smaller font for longer quotes
    const quoteFontSize = quoteText.length > 100 ? 20 : layout.titleSize;
    slide.addText(quoteText, {
      x: layout.titleX,
      y: layout.titleY,
      w: layout.titleW,
      h: layout.titleH,
      fontSize: quoteFontSize,
      bold: true,
      color: NotesThemeHelper.getTitleColor(this.themeConfig.id, layout),
      align: 'center',
      valign: 'middle',
      italic: true,
      fontFace: this.themeConfig.fonts.head
    });

    // Author
    if (author) {
      slide.addText(`— ${author}`, {
        x: layout.titleX,
        y: (layout.titleY || 2.0) + (layout.titleH || 3.5) + 0.3,
        w: layout.titleW,
        h: 0.6,
        fontSize: 20,
        color: NotesThemeHelper.getTitleColor(this.themeConfig.id, layout),
        align: 'right'
      });
    }
  }

  private createBigNumberSlide(slide: PptxGenJS.Slide, data: Slide, layout: LayoutDefinition): void {
    // Big number at top (white) - content[0]
    if (data.content.length > 0) {
      const numberText = data.content[0] ?? '';
      slide.addText(numberText, {
        x: layout.contentX,
        y: layout.contentY,
        w: layout.contentW,
        h: layout.contentH,
        fontSize: layout.bignumberSize || 88,
        bold: true,
        color: layout.bignumberColor || 'FFFFFF',
        align: 'center',
        valign: 'middle'
      });
    }

    // Title in the middle - content[1]
    if (data.content.length > 1 && data.content[1]) {
      slide.addText(data.content[1], {
        x: layout.titleX,
        y: layout.titleY,
        w: layout.titleW,
        h: layout.titleH,
        fontSize: layout.titleSize,
        color: NotesThemeHelper.getTitleColor(this.themeConfig.id, layout),
        align: layout.titleAlign || 'center',
        valign: 'top'
      });
    }

    // Subtitle below title - content[2]
    if (data.content.length > 2 && data.content[2]) {
      slide.addText(data.content[2], {
        x: layout.titleX,
        y: layout.titleY + (layout.titleH || 0.6) + 0.1,
        w: layout.titleW,
        h: 0.5,
        fontSize: layout.contentSize,
        color: NotesThemeHelper.getContentColor(this.themeConfig.id, layout),
        align: 'center',
        valign: 'top'
      });
    }
  }

  private createConclusionSlide(slide: PptxGenJS.Slide, data: Slide, layout: LayoutDefinition): void {
    // Title (only if provided)
    if (data.title) {
      slide.addText(data.title.toUpperCase(), {
        x: layout.titleX,
        y: layout.titleY,
        w: layout.titleW,
        h: layout.titleH,
        fontSize: layout.titleSize,
        bold: layout.titleBold !== false,
        color: NotesThemeHelper.getTitleColor(this.themeConfig.id, layout),
        align: layout.titleAlign || 'center',
        fontFace: this.themeConfig.fonts.head
      });
    }

    // Summary Points
    if (data.content.length > 0) {
      const fontSize = layout.contentSize;
      // Moderate line spacing
      const lineSpacing = fontSize >= 18 ? 30 : fontSize >= 14 ? 28 : 26;

      // Use check marks for conclusion slides
      slide.addText(
        data.content.map(item => ({ text: item, options: { bullet: { code: '2713' } } })),
        {
          x: layout.contentX,
          y: layout.contentY,
          w: layout.contentW,
          h: layout.contentH,
          fontSize,
          color: NotesThemeHelper.getContentColor(this.themeConfig.id, layout),
          bullet: { indent: 20, color: '6D7738' },
          lineSpacing,
          valign: 'top'
        }
      );
    }
  }

  private async createImageTextSlide(slide: PptxGenJS.Slide, data: Slide, layout: LayoutDefinition): Promise<void> {
    const imageSource = data.imageData || (data.useImage && data.imageIndex !== undefined && this.images[data.imageIndex]);
    
    // Title (only if provided)
    if (data.title) {
      slide.addText(data.title.toUpperCase(), {
        x: layout.titleX,
        y: layout.titleY,
        w: layout.titleW,
        h: layout.titleH,
        fontSize: layout.titleSize,
        bold: layout.titleBold !== false,
        color: NotesThemeHelper.getTitleColor(this.themeConfig.id, layout),
        align: 'center',
        fontFace: this.themeConfig.fonts.head
      });
    }

    // Image (only if provided)
    if (imageSource && typeof imageSource === 'string' && imageSource.startsWith('data:image/')) {
      try {
        await this.addStyledImage(
          slide,
          imageSource,
          layout.imageX || 1,
          layout.imageY || 1.5,
          layout.imageW || 4.0,
          layout.imageH || 3.0,
          { shadow: true, rounded: false }
        );
      } catch (error) {
        // Continue to add text content
      }
    }

    // Text Content
    if (data.content.length > 0) {
      const fontSize = layout.contentSize;
      // Moderate line spacing
      const lineSpacing = fontSize >= 16 ? 26 : 24;

      // Use arrows for image_text slides (points to image)
      slide.addText(
        data.content.map(item => ({ text: item, options: { bullet: { code: '2022' } } })),
        {
          x: layout.contentX,
          y: layout.contentY,
          w: layout.contentW,
          h: layout.contentH,
          fontSize,
          color: NotesThemeHelper.getContentColor(this.themeConfig.id, layout),
          bullet: { indent: 15, color: '6D7738' },
          lineSpacing,
          valign: 'middle'
        }
      );
    }
  }

  private async createImageFullSlide(slide: PptxGenJS.Slide, data: Slide, layout: LayoutDefinition): Promise<void> {
    const imageSource = data.imageData || (data.useImage && data.imageIndex !== undefined && this.images[data.imageIndex]);
    
    if (!imageSource || typeof imageSource !== 'string' || !imageSource.startsWith('data:image/')) {
      return;
    }
    
    // Add full-screen image with cover sizing (fills slide, preserves aspect ratio, may crop)
    try {
      slide.addImage({
        data: imageSource,
        x: 0,
        y: 0,
        w: '100%',
        h: '100%',
        sizing: { type: 'cover', w: '100%', h: '100%' }
      });
    } catch (error) {
      // Image failed, continue to add text
    }

    // Semi-transparent background for text overlay at bottom of slide
    const overlayHeight = layout.titleH + 0.5;
    const overlayY = 5.625 - overlayHeight;  // Position at bottom (16:9 slide height is 5.625)
    
    slide.addShape(this.pptx.ShapeType.rect, {
      x: 0,
      y: overlayY,
      w: '100%',
      h: overlayHeight,
      fill: { color: '000000', transparency: 50 },
      line: { type: 'none' }
    });

    // Title overlay
    if (data.title) {
      slide.addText(data.title.toUpperCase(), {
        x: layout.titleX,
        y: overlayY,
        w: layout.titleW,
        h: overlayHeight,
        fontSize: layout.titleSize,
        bold: true,
        color: layout.titleColor,  // Use layout color directly since background is covered by image
        align: layout.titleAlign || 'center',
        valign: 'middle',
        fontFace: this.themeConfig.fonts.head
      });
    }
  }

  private createQuestionsSlide(slide: PptxGenJS.Slide, data: Slide, layout: LayoutDefinition): void {
    if (data.title) {
      slide.addText(data.title.toUpperCase(), {
        x: layout.titleX,
        y: layout.titleY,
        w: layout.titleW,
        h: layout.titleH,
        fontSize: layout.titleSize,
        bold: layout.titleBold !== false,
        color: NotesThemeHelper.getTitleColor(this.themeConfig.id, layout),
        align: layout.titleAlign || 'center',
        valign: 'middle',
        fontFace: this.themeConfig.fonts.head
      });
    }

    if (data.content.length > 0) {
      const fontSize = layout.contentSize;
      const lineSpacing = fontSize >= 16 ? 24 : 20;

      slide.addText(data.content.join('\n'), {
        x: layout.contentX,
        y: layout.contentY,
        w: layout.contentW,
        h: layout.contentH,
        fontSize,
        color: NotesThemeHelper.getContentColor(this.themeConfig.id, layout),
        align: 'center',
        lineSpacing
      });
    }
  }
}
