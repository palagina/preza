// PowerPoint Generator using PptxGenJS
import PptxGenJS from 'pptxgenjs';
import type { PresentationData, Slide, PresentationTheme } from '../types';

export class PowerPointGenerator {
  private pptx: PptxGenJS;
  private theme: PresentationTheme;
  private images: string[] = [];

  constructor() {
    this.pptx = new PptxGenJS();
    // Default theme
    this.theme = {
      primaryColor: '#1F4788',
      secondaryColor: '#E8F2FF',
      accentColor: '#60A5FA',
      textColor: '#1F2937'
    };
    this.setupDefaults();
  }

  private setupDefaults() {
    this.pptx.author = 'Preza - AI Presentation Generator';
    this.pptx.company = 'Preza';
    this.pptx.revision = '1';
    this.pptx.subject = 'AI Generated Presentation';
    this.pptx.layout = 'LAYOUT_16x9';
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
    const { shadow = true, border = true, rounded = true } = options;

    // Add shadow effect
    if (shadow) {
      slide.addShape(this.pptx.ShapeType.rect, {
        x: x + 0.05,
        y: y + 0.05,
        w,
        h,
        fill: { color: '000000', transparency: 90 },
        line: { type: 'none' },
      });
    }

    // Add the image with aspect ratio preserved
    slide.addImage({
      data: imageData,
      x,
      y,
      w,
      h,
      rounding: rounded,
      sizing: {
        type: 'contain',
        w,
        h,
      },
    });

    // Add border
    if (border) {
      slide.addShape(this.pptx.ShapeType.rect, {
        x,
        y,
        w,
        h,
        fill: { type: 'none' },
        line: { color: this.theme.accentColor.replace('#', ''), width: 2 },
      });
    }
  }

  async generatePresentation(
    data: PresentationData,
    theme: PresentationTheme,
    images: string[] = []
  ): Promise<void> {
    this.pptx.title = data.title;
    this.theme = theme;
    this.images = images;

    if (data.metadata?.author) {
      this.pptx.author = data.metadata.author;
    }

    for (const slideData of data.slides) {
      this.createSlide(slideData);
    }

    await this.pptx.writeFile({ fileName: `${data.title}.pptx` });
  }

  private createSlide(slideData: Slide): void {
    const slide = this.pptx.addSlide();

    switch (slideData.layout) {
      case 'title_slide':
        this.createTitleSlide(slide, slideData);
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
    slide.background = { color: this.theme.primaryColor.replace('#', '') };

    const titleSize = data.emphasis === 'title' ? 60 : 48;

    // Title with better positioning (constrained to slide bounds)
    slide.addText(data.title, {
      x: 0.5,
      y: 2.2,
      w: 9.0,
      h: 1.2,
      fontSize: titleSize,
      bold: true,
      color: 'FFFFFF',
      align: 'center',
      valign: 'middle',
    });

    // Decorative accent line under title - centered and positioned below title text
    slide.addShape(this.pptx.ShapeType.rect, {
      x: 3.75,
      y: 3.5,
      w: 2.5,
      h: 0.05,
      fill: { color: this.theme.accentColor.replace('#', '') },
    });

    if (data.content.length > 0) {
      slide.addText(data.content[0], {
        x: 0.5,
        y: 3.9,
        w: 9.0,
        h: 0.6,
        fontSize: 22,
        color: 'FFFFFF',
        align: 'center',
      });
    }
  }

  private createBulletPointsSlide(slide: any, data: Slide): void {
    slide.background = { color: this.theme.secondaryColor.replace('#', '') };

    // Title with accent line
    slide.addText(data.title, {
      x: 0.6,
      y: 0.6,
      w: 8.8,
      h: 0.7,
      fontSize: 36,
      bold: true,
      color: this.theme.primaryColor.replace('#', ''),
    });

    // Decorative line under title
    slide.addShape(this.pptx.ShapeType.rect, {
      x: 0.6,
      y: 1.35,
      w: 8.8,
      h: 0.04,
      fill: { color: this.theme.accentColor.replace('#', '') },
    });

    // Bullet points with better spacing (constrained to slide bounds)
    if (data.content.length > 0) {
      // Calculate font size based on content length
      const totalTextLength = data.content.join(' ').length;
      const fontSize = totalTextLength > 250 ? 17 : totalTextLength > 180 ? 18 : 20;
      const lineSpacing = totalTextLength > 250 ? 30 : 36;

      slide.addText(
        data.content.map(item => ({ text: item, options: { bullet: true } })),
        {
          x: 0.8,
          y: 1.8,
          w: 8.4,
          h: 3.5,
          fontSize: fontSize,
          color: this.theme.textColor.replace('#', ''),
          bullet: { indent: 27 },
          lineSpacing: lineSpacing,
        }
      );
    }
  }

  private createTwoColumnSlide(slide: any, data: Slide): void {
    slide.background = { color: 'F5F5F0' }; // Warm off-white background like the reference

    // Title with accent line
    slide.addText(data.title, {
      x: 0.6,
      y: 0.6,
      w: 8.8,
      h: 0.7,
      fontSize: 36,
      bold: true,
      color: this.theme.primaryColor.replace('#', ''),
    });

    // Decorative line
    slide.addShape(this.pptx.ShapeType.rect, {
      x: 0.6,
      y: 1.35,
      w: 8.8,
      h: 0.04,
      fill: { color: this.theme.accentColor.replace('#', '') },
    });

    const midpoint = Math.ceil(data.content.length / 2);
    const leftContent = data.content.slice(0, midpoint);
    const rightContent = data.content.slice(midpoint);

    // Calculate font size based on content
    const totalLength = data.content.join(' ').length;
    const fontSize = totalLength > 300 ? 14 : totalLength > 200 ? 15 : 16;
    const lineSpacing = totalLength > 300 ? 20 : 22;

    // Left content box with shadow and border (safe boundaries)
    if (leftContent.length > 0) {
      // Shadow for left box
      slide.addShape(this.pptx.ShapeType.rect, {
        x: 0.65,
        y: 1.85,
        w: 4.1,
        h: 3.5,
        fill: { color: '000000', transparency: 92 },
        line: { type: 'none' },
      });

      // Left content card
      slide.addShape(this.pptx.ShapeType.rect, {
        x: 0.6,
        y: 1.8,
        w: 4.1,
        h: 3.5,
        fill: { color: 'FDFCFA' },
        line: { color: this.theme.accentColor.replace('#', ''), width: 1.5 },
      });

      slide.addText(leftContent.join('\n\n'), {
        x: 0.8,
        y: 2.0,
        w: 3.7,
        h: 3.1,
        fontSize: fontSize,
        color: this.theme.textColor.replace('#', ''),
        lineSpacing: lineSpacing,
      });
    }

    // Right content box with shadow and border (safe boundaries)
    if (rightContent.length > 0) {
      // Shadow for right box
      slide.addShape(this.pptx.ShapeType.rect, {
        x: 5.05,
        y: 1.85,
        w: 4.1,
        h: 3.5,
        fill: { color: '000000', transparency: 92 },
        line: { type: 'none' },
      });

      // Right content card
      slide.addShape(this.pptx.ShapeType.rect, {
        x: 5.0,
        y: 1.8,
        w: 4.1,
        h: 3.5,
        fill: { color: 'FDFCFA' },
        line: { color: this.theme.accentColor.replace('#', ''), width: 1.5 },
      });

      slide.addText(rightContent.join('\n\n'), {
        x: 5.2,
        y: 2.0,
        w: 3.7,
        h: 3.1,
        fontSize: fontSize,
        color: this.theme.textColor.replace('#', ''),
        lineSpacing: lineSpacing,
      });
    }
  }

  private createQuoteSlide(slide: any, data: Slide): void {
    slide.background = { color: this.theme.primaryColor.replace('#', '') };

    const quoteText = data.content.length > 0 ? data.content[0] : data.title;

    slide.addText(`"${quoteText}"`, {
      x: 1.0,
      y: 1.8,
      w: 8.0,
      h: 2.5,
      fontSize: 40,
      bold: true,
      color: 'FFFFFF',
      align: 'center',
      valign: 'middle',
      italic: true,
    });

    if (data.content.length > 1) {
      slide.addText(`— ${data.content[1]}`, {
        x: 1.0,
        y: 4.5,
        w: 8.0,
        h: 0.5,
        fontSize: 20,
        color: 'FFFFFF',
        align: 'right',
      });
    }
  }

  private createBigNumberSlide(slide: any, data: Slide): void {
    slide.background = { color: 'FFFFFF' };

    // Title with accent line
    slide.addText(data.title, {
      x: 0.6,
      y: 0.6,
      w: 8.8,
      h: 0.7,
      fontSize: 32,
      bold: true,
      color: this.theme.primaryColor.replace('#', ''),
      align: 'center',
    });

    // Decorative line
    slide.addShape(this.pptx.ShapeType.rect, {
      x: 3.5,
      y: 1.35,
      w: 3.0,
      h: 0.04,
      fill: { color: this.theme.accentColor.replace('#', '') },
    });

    // Big number
    if (data.content.length > 0) {
      slide.addText(data.content[0], {
        x: 1.0,
        y: 1.8,
        w: 8.0,
        h: 2.2,
        fontSize: 96,
        bold: true,
        color: this.theme.accentColor.replace('#', ''),
        align: 'center',
        valign: 'middle',
      });
    }

    // Description
    if (data.content.length > 1) {
      slide.addText(data.content[1], {
        x: 1.0,
        y: 4.2,
        w: 8.0,
        h: 0.8,
        fontSize: 22,
        color: this.theme.textColor.replace('#', ''),
        align: 'center',
      });
    }
  }

  private createConclusionSlide(slide: any, data: Slide): void {
    slide.background = { color: this.theme.primaryColor.replace('#', '') };

    // Title with accent line (adjusted for more content space)
    slide.addText(data.title, {
      x: 0.5,
      y: 0.8,
      w: 9.0,
      h: 0.8,
      fontSize: 44,
      bold: true,
      color: 'FFFFFF',
      align: 'center',
    });

    // Decorative accent line
    slide.addShape(this.pptx.ShapeType.rect, {
      x: 3.5,
      y: 1.75,
      w: 3.0,
      h: 0.05,
      fill: { color: this.theme.accentColor.replace('#', '') },
    });

    // Summary points with dynamic sizing (constrained to slide bounds)
    if (data.content.length > 0) {
      // Calculate font size based on content
      const totalTextLength = data.content.join(' ').length;
      const fontSize = totalTextLength > 250 ? 16 : totalTextLength > 180 ? 18 : 20;
      const lineSpacing = totalTextLength > 250 ? 26 : 30;

      slide.addText(
        data.content.map(item => ({ text: item, options: { bullet: true } })),
        {
          x: 1.5,
          y: 2.1,
          w: 7.0,
          h: 3.2,
          fontSize: fontSize,
          color: 'FFFFFF',
          bullet: { indent: 20 },
          lineSpacing: lineSpacing,
          valign: 'top',
        }
      );
    }
  }

  private createImageTextSlide(slide: any, data: Slide): void {
    slide.background = { color: 'F5F5F0' }; // Warm off-white

    // Title with accent line
    slide.addText(data.title, {
      x: 0.6,
      y: 0.6,
      w: 8.8,
      h: 0.7,
      fontSize: 36,
      bold: true,
      color: this.theme.primaryColor.replace('#', ''),
    });

    // Decorative line
    slide.addShape(this.pptx.ShapeType.rect, {
      x: 0.6,
      y: 1.35,
      w: 8.8,
      h: 0.04,
      fill: { color: this.theme.accentColor.replace('#', '') },
    });

    // Add image if specified
    if (data.useImage && data.imageIndex !== undefined && this.images[data.imageIndex]) {
      // Use the styled image helper for professional appearance
      this.addStyledImage(slide, this.images[data.imageIndex], 0.6, 1.65, 4.0, 3.4, {
        shadow: true,
        border: true,
        rounded: true,
      });

      // Text content box on the right (constrained to slide bounds)
      if (data.content.length > 0) {
        // Shadow for text box
        slide.addShape(this.pptx.ShapeType.rect, {
          x: 4.85,
          y: 1.7,
          w: 4.5,
          h: 3.4,
          fill: { color: '000000', transparency: 92 },
          line: { type: 'none' },
        });

        // Text content card
        slide.addShape(this.pptx.ShapeType.rect, {
          x: 4.8,
          y: 1.65,
          w: 4.5,
          h: 3.4,
          fill: { color: 'FDFCFA' },
          line: { color: this.theme.accentColor.replace('#', ''), width: 1.5 },
        });

        // Determine font size based on content length
        const totalTextLength = data.content.join(' ').length;
        const fontSize = totalTextLength > 200 ? 14 : totalTextLength > 150 ? 15 : 16;
        const lineSpacing = totalTextLength > 200 ? 20 : 22;

        // Use bullet points for better formatting
        slide.addText(
          data.content.map(item => ({ text: item, options: { bullet: true } })),
          {
            x: 5.0,
            y: 1.85,
            w: 4.1,
            h: 3.0,
            fontSize: fontSize,
            color: this.theme.textColor.replace('#', ''),
            bullet: { indent: 15 },
            lineSpacing: lineSpacing,
            valign: 'top',
          }
        );
      }
    } else {
      // No image available, just show content
      if (data.content.length > 0) {
        slide.addText(
          data.content.map(item => ({ text: item, options: { bullet: true } })),
          {
            x: 0.8,
            y: 1.8,
            w: 8.4,
            h: 3.5,
            fontSize: 20,
            color: this.theme.textColor.replace('#', ''),
            bullet: { indent: 27 },
            lineSpacing: 36,
          }
        );
      }
    }
  }

  private createImageFullSlide(slide: any, data: Slide): void {
    slide.background = { color: this.theme.primaryColor.replace('#', '') };

    // Add full-screen image with aspect ratio preserved (centered)
    if (data.useImage && data.imageIndex !== undefined && this.images[data.imageIndex]) {
      slide.addImage({
        data: this.images[data.imageIndex],
        x: 0,
        y: 0,
        w: '100%',
        h: '100%',
        sizing: {
          type: 'contain',
          w: '100%',
          h: '100%',
        },
      });

      // Gradient overlay for better text readability
      slide.addShape(this.pptx.ShapeType.rect, {
        x: 0,
        y: 4.3,
        w: 10.0,
        h: 1.3,
        fill: {
          type: 'solid',
          color: '000000',
          transparency: 30,
        },
      });

      slide.addText(data.title, {
        x: 0.5,
        y: 4.5,
        w: 9.0,
        h: 0.9,
        fontSize: 44,
        bold: true,
        color: 'FFFFFF',
        align: 'center',
        valign: 'middle',
        shadow: {
          type: 'outer',
          blur: 8,
          offset: 3,
          angle: 45,
          color: '000000',
          opacity: 0.5,
        },
      });
    } else {
      // Fallback if no image
      slide.addText(data.title, {
        x: 0.5,
        y: 2.2,
        w: 9.0,
        h: 1.2,
        fontSize: 48,
        bold: true,
        color: 'FFFFFF',
        align: 'center',
        valign: 'middle',
      });
    }
  }

  private createQuestionsSlide(slide: any, data: Slide): void {
    slide.background = { color: 'FFFFFF' };

    // Large centered "Questions?" title (constrained to slide bounds)
    slide.addText(data.title || 'Questions?', {
      x: 0.5,
      y: 2.0,
      w: 9.0,
      h: 1.2,
      fontSize: 60,
      bold: true,
      color: this.theme.primaryColor.replace('#', ''),
      align: 'center',
      valign: 'middle',
    });

    // Optional content/discussion prompts below
    if (data.content.length > 0) {
      slide.addText(
        data.content.map(item => ({ text: item, options: { bullet: false } })),
        {
          x: 2.0,
          y: 3.8,
          w: 6.0,
          h: 1.2,
          fontSize: 18,
          color: this.theme.textColor.replace('#', ''),
          align: 'center',
          lineSpacing: 28,
        }
      );
    }
  }
}
