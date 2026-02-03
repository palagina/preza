// PowerPoint Generator using PptxGenJS
import PptxGenJS from 'pptxgenjs';
import type { PresentationData, Slide } from '../types';
import { getTheme } from '../themes';
import type { ThemeConfig, LayoutDefinition } from '../themes';
import i18n from '../i18n/config';
import { BotanicalBackgroundManager } from './backgrounds/BotanicalBackgroundManager';

export class PowerPointGenerator {
  private pptx: PptxGenJS;
  private themeConfig: ThemeConfig;
  private images: string[] = [];
  private slideIndex = 0;
  private totalSlides = 0;
  private botanicalBgManager: BotanicalBackgroundManager;

  constructor() {
    this.pptx = new PptxGenJS();
    // Default theme - will be overridden in generatePresentation
    this.themeConfig = getTheme('botanical');
    this.botanicalBgManager = new BotanicalBackgroundManager();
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
    slide: any,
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
    console.log(`[PptxGenerator] Using theme: ${this.themeConfig.name} (${this.themeConfig.id})`);
    
    // Reset botanical backgrounds for new presentation
    if (this.themeConfig.id === 'botanical') {
      this.botanicalBgManager.reset();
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
    
    // For botanical theme, rotate through appropriate backgrounds
    if (this.themeConfig.id === 'botanical') {
      if (slideData.layout === 'bullet_points' || slideData.layout === 'image_text' || slideData.layout === 'image_full') {
        layout = { ...layout, background: this.botanicalBgManager.getNextBasicBackground() };
      } else if (slideData.layout === 'quote') {
        layout = { ...layout, background: this.botanicalBgManager.getNextHalfBackground() };
      }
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
        slide.background = { color: this.themeConfig.colors.background };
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
        x: 0.3,
        y: 5.2,
        w: 5.0,
        h: 0.35,
        fontSize: 8,
        color: layout.contentColor,
        align: 'left',
        valign: 'bottom',
        italic: true,
        hyperlink: {
          url: 'https://chrome.google.com/webstore/search/Preza'
        }
      });
    }
  }

  private createTitleSlide(slide: any, data: Slide, layout: LayoutDefinition): void {
    // Title - use layout positioning
    if (data.title) {
      slide.addText(data.title.toUpperCase(), {
        x: layout.titleX,
        y: layout.titleY,
        w: layout.titleW,
        h: layout.titleH,
        fontSize: layout.titleSize,
        bold: layout.titleBold !== false,
        color: layout.titleColor,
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
        color: layout.contentColor,
        align: layout.contentAlign || 'center',
        valign: 'top',
        fontFace: this.themeConfig.fonts.body
      });
    }
  }

  private createBulletPointsSlide(slide: any, data: Slide, layout: LayoutDefinition): void {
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
        align: layout.titleAlign || 'left',
        fontFace: this.themeConfig.fonts.head,
        valign: 'middle'
      });
    }

    // Content - bullet points
    if (data.content.length > 0) {
      const fontSize = layout.contentSize;
      const lineSpacing = fontSize >= 18 ? 28 : fontSize >= 14 ? 24 : 20;

      slide.addText(
        data.content.map(item => ({ text: item, options: { bullet: true } })),
        {
          x: layout.contentX,
          y: layout.contentY,
          w: layout.contentW,
          h: layout.contentH,
          fontSize,
          color: layout.contentColor,
          bullet: { indent: 20, color: this.themeConfig.colors.accent },
          lineSpacing,
          valign: 'top',
          fontFace: this.themeConfig.fonts.body
        }
      );
    }
  }

  private createTwoColumnSlide(slide: any, data: Slide, layout: LayoutDefinition): void {
    // Title
    if (data.title) {
      slide.addText(data.title.toUpperCase(), {
        x: layout.titleX,
        y: layout.titleY,
        w: layout.titleW,
        h: layout.titleH,
        fontSize: layout.titleSize,
        bold: true,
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
    const sharedFontSize = layout.contentSize;
    const lineSpacing = sharedFontSize >= 18 ? 24 : 20;

    // Left Column
    if (leftContent.length > 0) {
      slide.addText(leftContent.join('\n\n'), {
        x: layout.contentX,
        y: layout.contentY,
        w: 3.0,
        h: layout.contentH,
        fontSize: sharedFontSize,
        color: layout.contentColor,
        lineSpacing: lineSpacing,
        valign: 'top'
      });
    }

    // Right Column
    if (rightContent.length > 0) {
      slide.addText(rightContent.join('\n\n'), {
        x: layout.contentX + 5.5,
        y: layout.contentY,
        w: 3.0,
        h: layout.contentH,
        fontSize: sharedFontSize,
        color: layout.contentColor,
        lineSpacing: lineSpacing,
        valign: 'top'
      });
    }
  }

  private createQuoteSlide(slide: any, data: Slide, layout: LayoutDefinition): void {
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
      color: layout.titleColor,
      fontFace: this.themeConfig.fonts.head,
      transparency: 70
    });

    // Quote
    slide.addText(quoteText, {
      x: layout.titleX,
      y: layout.titleY,
      w: layout.titleW,
      h: layout.titleH,
      fontSize: layout.titleSize,
      bold: true,
      color: layout.titleColor,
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
        color: layout.titleColor,
        align: 'right'
      });
    }
  }

  private createBigNumberSlide(slide: any, data: Slide, layout: LayoutDefinition): void {
    // Title (only if provided)
    if (data.title) {
      slide.addText(data.title.toUpperCase(), {
        x: layout.titleX,
        y: layout.titleY,
        w: layout.titleW,
        h: layout.titleH,
        fontSize: layout.titleSize,
        bold: true,
        color: layout.titleColor,
        align: layout.titleAlign || 'center'
      });
    }

    if (data.content.length > 0) {
      const valueText = data.content[0] ?? '';
      const unitText = data.content[1] ?? '';
      const containsNumber = /\d/.test(valueText);
      const isShortEnough = valueText.trim().length <= 15;
      const canUseBigFont = containsNumber && isShortEnough;

      if (canUseBigFont && unitText) {
        // Big number (the actual metric) - large and prominent
        slide.addText(valueText, {
          x: layout.contentX,
          y: layout.contentY,
          w: layout.contentW,
          h: layout.contentH * 0.6,
          fontSize: layout.contentSize || 120,
          bold: true,
          color: layout.contentColor,
          align: 'center',
          valign: 'middle'
        });

        // Label/unit text - smaller, below the number
        if (unitText) {
          slide.addText(unitText, {
            x: layout.contentX,
            y: layout.contentY + (layout.contentH * 0.6),
            w: layout.contentW,
            h: 0.8,
            fontSize: 32,
            bold: false,
            color: layout.contentColor,
            align: 'center',
            valign: 'top'
          });
        }

        // Optional description
        const descIndex = unitText ? 2 : 1;
        if (data.content.length > descIndex && data.content[descIndex]) {
          slide.addText(data.content[descIndex], {
            x: layout.contentX,
            y: layout.contentY + (layout.contentH * 0.75),
            w: layout.contentW,
            h: 1.0,
            fontSize: 24,
            color: layout.contentColor,
            align: 'center'
          });
        }
      } else {
        // Text doesn't contain a number or is too long - use adaptive sizing
        const textLength = valueText.length;
        let fontSize = 48;
        if (textLength > 50) fontSize = 32;
        else if (textLength > 30) fontSize = 40;
        
        slide.addText(valueText, {
          x: layout.contentX,
          y: layout.contentY,
          w: layout.contentW,
          h: layout.contentH * 0.6,
          fontSize,
          bold: true,
          color: layout.contentColor,
          align: 'center',
          valign: 'middle'
        });

        // Optional description
        if (data.content.length > 1 && data.content[1]) {
          slide.addText(data.content[1], {
            x: layout.contentX,
            y: layout.contentY + (layout.contentH * 0.6),
            w: layout.contentW,
            h: 1.0,
            fontSize: 24,
            color: layout.contentColor,
            align: 'center'
          });
        }
      }
    }
  }

  private createConclusionSlide(slide: any, data: Slide, layout: LayoutDefinition): void {
    // Title (only if provided)
    if (data.title) {
      slide.addText(data.title.toUpperCase(), {
        x: layout.titleX,
        y: layout.titleY,
        w: layout.titleW,
        h: layout.titleH,
        fontSize: layout.titleSize,
        bold: true,
        color: layout.titleColor,
        align: layout.titleAlign || 'center',
        fontFace: this.themeConfig.fonts.head
      });
    }

    // Summary Points
    if (data.content.length > 0) {
      const fontSize = layout.contentSize;
      const lineSpacing = fontSize >= 18 ? 30 : fontSize >= 14 ? 24 : 20;

      slide.addText(
        data.content.map(item => ({ text: item, options: { bullet: true } })),
        {
          x: layout.contentX,
          y: layout.contentY,
          w: layout.contentW,
          h: layout.contentH,
          fontSize,
          color: layout.contentColor,
          bullet: { indent: 20, color: layout.contentColor },
          lineSpacing,
          valign: 'top'
        }
      );
    }
  }

  private async createImageTextSlide(slide: any, data: Slide, layout: LayoutDefinition): Promise<void> {
    const imageSource = data.imageData || (data.useImage && data.imageIndex !== undefined && this.images[data.imageIndex]);
    
    // Title (only if provided)
    if (data.title) {
      slide.addText(data.title.toUpperCase(), {
        x: layout.titleX,
        y: layout.titleY,
        w: layout.titleW,
        h: layout.titleH,
        fontSize: layout.titleSize,
        bold: true,
        color: layout.titleColor,
        fontFace: this.themeConfig.fonts.head
      });
    }

    // Image (only if provided)
    if (imageSource && typeof imageSource === 'string' && imageSource.startsWith('data:image/')) {
      try {
        await this.addStyledImage(
          slide,
          imageSource,
          layout.imageX || 0.8,
          layout.imageY || 1.7,
          layout.imageW || 4.5,
          layout.imageH || 3.5,
          { shadow: true, rounded: false }
        );
      } catch (error) {
        // Continue to add text content
      }
    }

    // Text Content
    if (data.content.length > 0) {
      const fontSize = layout.contentSize;
      const lineSpacing = fontSize >= 16 ? 24 : 20;

      slide.addText(
        data.content.map(item => ({ text: item, options: { bullet: true } })),
        {
          x: layout.contentX,
          y: layout.contentY,
          w: layout.contentW,
          h: layout.contentH,
          fontSize,
          color: layout.contentColor,
          bullet: { indent: 15, color: this.themeConfig.colors.accent },
          lineSpacing,
          valign: 'top'
        }
      );
    }
  }

  private async createImageFullSlide(slide: any, data: Slide, layout: LayoutDefinition): Promise<void> {
    const imageSource = data.imageData || (data.useImage && data.imageIndex !== undefined && this.images[data.imageIndex]);
    
    if (!imageSource || typeof imageSource !== 'string' || !imageSource.startsWith('data:image/')) {
      return;
    }
    
    // Add full-screen image
    try {
      slide.addImage({
        data: imageSource,
        x: layout.imageX || 0,
        y: layout.imageY || 0,
        w: layout.imageW || '100%',
        h: layout.imageH || '100%',
        sizing: { type: 'contain', w: layout.imageW || '100%', h: layout.imageH || '100%' }
      });
    } catch (error) {
      // Image failed, continue to add text
    }

    // Semi-transparent background for text overlay
    slide.addShape(this.pptx.ShapeType.rect, {
      x: 0,
      y: layout.titleY,
      w: '100%',
      h: layout.titleH,
      fill: { color: '000000', transparency: 50 },
      line: { type: 'none' }
    });

    // Title overlay
    if (data.title) {
      slide.addText(data.title.toUpperCase(), {
        x: layout.titleX,
        y: layout.titleY,
        w: layout.titleW,
        h: layout.titleH,
        fontSize: layout.titleSize,
        bold: true,
        color: layout.titleColor,
        align: layout.titleAlign || 'center',
        valign: 'middle',
        fontFace: this.themeConfig.fonts.head
      });
    }
  }

  private createQuestionsSlide(slide: any, data: Slide, layout: LayoutDefinition): void {
    if (data.title) {
      slide.addText(data.title.toUpperCase(), {
        x: layout.titleX,
        y: layout.titleY,
        w: layout.titleW,
        h: layout.titleH,
        fontSize: layout.titleSize,
        bold: true,
        color: layout.titleColor,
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
        color: layout.contentColor,
        align: 'center',
        lineSpacing
      });
    }
  }
}
