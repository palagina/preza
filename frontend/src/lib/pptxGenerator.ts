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
  private addStyledImage(
    slide: any,
    imageData: string,
    x: number,
    y: number,
    w: number,
    h: number,
    options: { shadow?: boolean; border?: boolean; rounded?: boolean } = {}
  ): void {
    const { shadow = true, border = false, rounded = true } = options;

    // Add shadow effect (simulated with a dark rect behind)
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

    // Add the image
    slide.addImage({
      data: imageData,
      x,
      y,
      w,
      h,
      rounding: rounded,
      // Use 'contain' to preserve original aspect ratio and avoid ugly stretching.
      // PptxGenJS will scale the image to fit the box while keeping its aspect ratio.
      sizing: { type: 'contain' },
    });

    // Add border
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
  }


  // Adaptive font sizing: shrink font when content is long so it fits slide
  private adaptFontSizeByCharCount(totalChars: number, baseSize: number, minSize = 10): number {
    if (!totalChars || totalChars <= 150) return baseSize;
    if (totalChars <= 250) return Math.max(minSize, baseSize - 2);
    if (totalChars <= 400) return Math.max(minSize, baseSize - 4);
    if (totalChars <= 600) return Math.max(minSize, baseSize - 6);
    if (totalChars <= 800) return Math.max(minSize, baseSize - 8);
    if (totalChars <= 1000) return Math.max(minSize, baseSize - 10);
    // Very long content: enforce small readable size
    return minSize;
  }

  async generatePresentation(
    data: PresentationData,
    theme: PresentationTheme,
    images: string[] = []
  ): Promise<string> {
    // Select theme definition
    const requestedThemeId = data.metadata?.theme?.toLowerCase();
    if (requestedThemeId && THEMES[requestedThemeId]) {
      this.activeThemeDef = THEMES[requestedThemeId];
    } else {
      // Select random theme if not specified or invalid
      const themeKeys = Object.keys(THEMES);
      const randomKey = themeKeys[Math.floor(Math.random() * themeKeys.length)];
      this.activeThemeDef = THEMES[randomKey];
    }

    this.setupDefaults();
    this.theme = theme;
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
      this.createSlide(slideData);
      this.slideIndex++;
    }

    const fileName = `${data.title}.pptx`;
    await this.pptx.writeFile({ fileName });
    
    // Return the filename so we can show it in downloads
    return fileName;
  }

  private createSlide(slideData: Slide): void {
    let slide;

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
        this.createImageTextSlide(slide, slideData);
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

    if (slideData.speakerNotes) {
      slide.addNotes(slideData.speakerNotes);
    }
  }

  private createTitleSlide(slide: any, data: Slide): void {
    // Only render title/subtitle if provided — do not insert fallback text.
    if (data.title) {
      slide.addText(data.title, {
        x: 0.5,
        y: 2.5,
        w: 9.0,
        h: 1.5,
        fontSize: 54,
        bold: true,
        color: 'FFFFFF',
        align: 'left',
        valign: 'bottom',
        fontFace: this.activeThemeDef.fonts.head
      });
    }

    // Subtitle / First content point
    if (data.content && data.content.length > 0 && data.content[0]) {
      slide.addText(data.content[0], {
        x: 0.5,
        y: 4.1,
        w: 9.0,
        h: 0.6,
        fontSize: 24,
        color: this.theme.accentColor.replace('#', ''),
        align: 'left',
        valign: 'top'
      });
    }
  }

  private createBulletPointsSlide(slide: any, data: Slide): void {
    // Cycle through 3 variations based on slide index to create visual interest
    const variant = this.slideIndex % 3;

    if (variant === 0) {
      this.renderClassicBulletPoints(slide, data);
    } else if (variant === 1) {
      this.renderSplitBulletPoints(slide, data);
    } else {
      this.renderCardBulletPoints(slide, data);
    }
  }

  private renderClassicBulletPoints(slide: any, data: Slide): void {
    // Title (only if provided)
    if (data.title) {
      slide.addText(data.title, {
        x: 1.2, // Indented to align with header bar
        y: 0.4, // Moved up to avoid overlap with header lines (was 0.8)
        w: 8.0,
        h: 0.8, // Increased height slightly
        fontSize: 32,
        bold: true,
        color: this.theme.primaryColor.replace('#', ''),
        fontFace: this.activeThemeDef.fonts.head,
        valign: 'middle' // Ensure vertical centering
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
          x: 1.2,
          y: 1.5, // Adjusted start position (was 1.8)
          w: 8.0,
          h: 4.5, // Increased height slightly
          fontSize,
          color: this.theme.textColor.replace('#', ''),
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
      slide.addText(data.title, {
        x: 0.4,
        y: 1.5,
        w: 2.8,
        h: 4.0,
        fontSize: 36,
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
      const fontSize = this.adaptFontSizeByCharCount(totalTextLength, 22, 12);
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
      h: 4.6,
      fill: { color: this.activeThemeDef.colors.background || 'FFFFFF' },
      line: { color: this.theme.secondaryColor.replace('#', ''), width: 1 },
      rectRadius: 0.2,
      shadow: { type: 'outer', blur: 5, offset: 2, color: '000000', opacity: 0.1 }
    });

    // Title centered at top
    if (data.title) {
      slide.addText(data.title, {
        x: 1.0,
        y: 0.8,
        w: 8.0,
        h: 0.6,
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
          y: 1.8,
          w: 7.0,
          h: 3.0,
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
    // Title (only if provided)
    if (data.title) {
      slide.addText(data.title, {
        x: 1.2,
        y: 0.4, // Moved up to avoid overlap (was 0.8)
        w: 8.0,
        h: 0.8,
        fontSize: 32,
        bold: true,
        color: this.theme.primaryColor.replace('#', ''),
        fontFace: this.activeThemeDef.fonts.head,
        valign: 'middle'
      });
    }

    const midpoint = Math.ceil(data.content.length / 2);
    const leftContent = data.content.slice(0, midpoint);
    const rightContent = data.content.slice(midpoint);

    // Left Column
    if (leftContent.length > 0) {
      const leftLen = leftContent.join(' ').length;
      const leftFont = this.adaptFontSizeByCharCount(leftLen, 18, 10);
      const leftLineSpacing = leftFont >= 18 ? 28 : 24;

      slide.addText(leftContent.join('\n\n'), {
        x: 0.8,
        y: 1.5, // Adjusted start position (was 1.8)
        w: 4.0,
        h: 4.5,
        fontSize: leftFont,
        color: this.theme.textColor.replace('#', ''),
        lineSpacing: leftLineSpacing,
        valign: 'top'
      });
    }

    // Right Column
    if (rightContent.length > 0) {
      const rightLen = rightContent.join(' ').length;
      const rightFont = this.adaptFontSizeByCharCount(rightLen, 18, 10);
      const rightLineSpacing = rightFont >= 18 ? 28 : 24;

      slide.addText(rightContent.join('\n\n'), {
        x: 5.2,
        y: 1.5, // Adjusted start position (was 1.8)
        w: 4.0,
        h: 4.5,
        fontSize: rightFont,
        color: this.theme.textColor.replace('#', ''),
        lineSpacing: rightLineSpacing,
        valign: 'top'
      });
    }
    
    // Vertical Divider Line
    slide.addShape(this.pptx.ShapeType.line, {
      x: 5.0,
      y: 1.5, // Adjusted start position (was 1.8)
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
      y: 1.5,
      w: 7.0,
      h: 3.0,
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
        h: 0.6,
        fontSize: 24,
        color: 'FFFFFF', // Ensure contrast on dark master
        align: 'center'
      });
    }

    if (data.content.length > 0) {
      // If we have a numeric value and a separate unit/label, render unit larger and number smaller
      const valueText = data.content[0] ?? '';
      const unitText = data.content[1] ?? '';
      const isNumeric = /^[-+]?\d[\d,\.\s%]*$/.test(valueText.trim());

      if (isNumeric && unitText) {
        // Big number (the actual metric) - large and prominent
        slide.addText(valueText, {
          x: 0.5,
          y: 1.8,
          w: 9.0,
          h: 2.0,
          fontSize: 120,
          bold: true,
          color: 'FFFFFF', // Ensure contrast on dark master
          align: 'center',
          valign: 'middle'
        });

        // Label/unit text - smaller, below the number
        slide.addText(unitText, {
          x: 0.5,
          y: 4.0,
          w: 9.0,
          h: 0.8,
          fontSize: 32,
          bold: false,
          color: 'FFFFFF',
          align: 'center',
          valign: 'top'
        });

        // Optional description only from content[2]
        if (data.content.length > 2 && data.content[2]) {
          slide.addText(data.content[2], {
            x: 2.0,
            y: 4.0,
            w: 6.0,
            h: 1.0,
            fontSize: 24,
            color: 'FFFFFF', // Ensure contrast on dark master
            align: 'center'
          });
        }
      } else {
        // The Number (fallback: big number) — only the provided number is shown
        slide.addText(data.content[0], {
          x: 0.5,
          y: 1.8,
          w: 9.0,
          h: 2.5,
          fontSize: 120,
          bold: true,
          color: 'FFFFFF',
          align: 'center',
          valign: 'middle',
          shadow: { type: 'outer', blur: 10, offset: 5, color: '000000', opacity: 0.3 }
        });

        // Optional description (content[1])
        if (data.content.length > 1 && data.content[1]) {
          slide.addText(data.content[1], {
            x: 2.0,
            y: 4.0,
            w: 6.0,
            h: 1.0,
            fontSize: 24,
            color: 'FFFFFF', // Ensure contrast on dark master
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
        fontSize: 44,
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

  private createImageTextSlide(slide: any, data: Slide): void {
    // Image
    if (data.useImage && data.imageIndex !== undefined && this.images[data.imageIndex]) {
      // Title (only if provided)
      if (data.title) {
        slide.addText(data.title, {
          x: 1.2,
          y: 0.8,
          w: 8.0,
          h: 0.6,
          fontSize: 32,
          bold: true,
          color: this.theme.primaryColor.replace('#', ''),
          fontFace: this.activeThemeDef.fonts.head
        });
      }

      this.addStyledImage(slide, this.images[data.imageIndex], 0.8, 1.8, 4.5, 3.2, {
        shadow: true,
        rounded: true
      });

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
    } else {
      // Fallback to bullet points if no image
      this.createBulletPointsSlide(slide, data);
    }
  }

  private createImageFullSlide(slide: any, data: Slide): void {
    // Full screen image
    if (data.useImage && data.imageIndex !== undefined && this.images[data.imageIndex]) {
      slide.addImage({
        data: this.images[data.imageIndex],
        x: 0,
        y: 0,
        w: '100%',
        h: '100%',
        sizing: { type: 'contain' }
      });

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
          y: 4.2,
          w: 9.0,
          h: 1.2,
          fontSize: 36,
          bold: true,
          color: 'FFFFFF',
          align: 'center',
          valign: 'middle',
          shadow: { type: 'outer', blur: 5, offset: 2, color: '000000' }
        });
      }
    } else {
      // No image: only create title if provided
      if (data.title) this.createTitleSlide(slide, data);
    }
  }

  private createQuestionsSlide(slide: any, data: Slide): void {
    // Use Content Master (Light) instead of Dark for Questions to be friendly
    // But we need to override the background if we want it to stand out
    // Let's stick to the logic: Questions usually end the presentation, so maybe Dark Master is better for "The End" feel
    // But user might want to show Q&A while lights are on. Let's use a clean centered layout.
    
    // We already assigned MASTER_CONTENT in the switch, but let's override for this specific slide if needed
    // Actually, let's use a custom layout here
    
    // Title only if provided; do not insert fallback text like 'Questions?'
    if (data.title) {
      slide.addText(data.title, {
        x: 0.5,
        y: 2.0,
        w: 9.0,
        h: 1.5,
        fontSize: 60,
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
