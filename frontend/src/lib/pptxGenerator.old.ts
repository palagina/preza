// PowerPoint Generator using PptxGenJS
import PptxGenJS from 'pptxgenjs';
import type { PresentationData, Slide, PresentationTheme } from '../types';

export class PowerPointGenerator {
  private pptx: PptxGenJS;
  private theme: PresentationTheme | null = null;
  private images: string[] = [];

  constructor() {
    this.pptx = new PptxGenJS();
    this.setupDefaults();
  }

  private setupDefaults() {
    // Set presentation defaults
    this.pptx.author = 'Preza - AI Presentation Generator';
    this.pptx.company = 'Preza';
    this.pptx.revision = '1';
    this.pptx.subject = 'AI Generated Presentation';
    
    // Define a professional theme
    this.pptx.layout = 'LAYOUT_16x9';
  }

  async generatePresentation(data: PresentationData, theme: PresentationTheme, images: string[] = []): Promise<void> {
    this.pptx.title = data.title;
    this.theme = theme;
    this.images = images;

    // Set metadata if provided
    if (data.metadata?.author) {
      this.pptx.author = data.metadata.author;
    }

    // Generate slides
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
      default:
        this.createBulletPointsSlide(slide, slideData);
    }

    // Add speaker notes if provided
    if (slideData.speakerNotes) {
      slide.addNotes(slideData.speakerNotes);
    }
  }

  private createTitleSlide(slide: any, data: Slide): void {
    const bgColor = data.backgroundColor?.replace('#', '') || '1F4788';
    const textColor = 'FFFFFF';

    slide.background = { color: bgColor };

    const titleSize = data.emphasis === 'title' ? 54 : data.emphasis === 'content' ? 36 : 44;
    const subtitleSize = data.emphasis === 'content' ? 24 : 20;

    slide.addText(data.title, {
      x: 0.5,
      y: 2.5,
      w: '90%',
      h: 1.5,
      fontSize: titleSize,
      bold: true,
      color: textColor,
      align: 'center',
      valign: 'middle',
    });

    if (data.content.length > 0) {
      slide.addText(data.content[0], {
        x: 0.5,
        y: 4.0,
        w: '90%',
        h: 0.5,
        fontSize: subtitleSize,
        color: textColor,
        align: 'center',
      });
    }
  }

  private createBulletPointsSlide(slide: any, data: Slide): void {
    const accentColor = data.accentColor?.replace('#', '') || '1F4788';
    const textColor = data.backgroundColor?.replace('#', '').toLowerCase().startsWith('f') ? '000000' : '333333';

    // Add title
    slide.addText(data.title, {
      x: 0.5,
      y: 0.5,
      w: '90%',
      h: 0.75,
      fontSize: data.emphasis === 'title' ? 36 : 32,
      bold: true,
      color: accentColor,
    });

    // Add bullet points
    const bulletText = data.content.map((item) => ({
      text: item,
      options: { bullet: true, breakLine: true },
    }));

    slide.addText(bulletText, {
      x: 0.5,
      y: 1.5,
      w: '90%',
      h: 4.0,
      fontSize: data.emphasis === 'content' ? 20 : 18,
      color: textColor,
      valign: 'top',
    });
  }

  private createImageLeftSlide(slide: any, data: Slide): void {
    // Add title
    slide.addText(data.title, {
      x: 0.5,
      y: 0.5,
      w: '90%',
      h: 0.75,
      fontSize: 32,
      bold: true,
      color: '1F4788',
    });

    // Add image on the left (if provided)
    if (data.imageData) {
      slide.addImage({
        data: data.imageData,
        x: 0.5,
        y: 1.5,
        w: 4.5,
        h: 4.0,
      });
    }

    // Add content on the right
    const bulletText = data.content.map((item) => ({
      text: item,
      options: { bullet: true, breakLine: true },
    }));

    slide.addText(bulletText, {
      x: 5.5,
      y: 1.5,
      w: 4.0,
      h: 4.0,
      fontSize: 16,
      color: '000000',
      valign: 'top',
    });
  }

  private createImageRightSlide(slide: any, data: Slide): void {
    // Add title
    slide.addText(data.title, {
      x: 0.5,
      y: 0.5,
      w: '90%',
      h: 0.75,
      fontSize: 32,
      bold: true,
      color: '1F4788',
    });

    // Add content on the left
    const bulletText = data.content.map((item) => ({
      text: item,
      options: { bullet: true, breakLine: true },
    }));

    slide.addText(bulletText, {
      x: 0.5,
      y: 1.5,
      w: 4.0,
      h: 4.0,
      fontSize: 16,
      color: '000000',
      valign: 'top',
    });

    // Add image on the right (if provided)
    if (data.imageData) {
      slide.addImage({
        data: data.imageData,
        x: 5.0,
        y: 1.5,
        w: 4.5,
        h: 4.0,
      });
    }
  }

  private createFullImageSlide(slide: any, data: Slide): void {
    // Add image as background
    if (data.imageData) {
      slide.addImage({
        data: data.imageData,
        x: 0,
        y: 0,
        w: '100%',
        h: '100%',
      });
    }

    // Add title overlay
    slide.addText(data.title, {
      x: 0.5,
      y: 0.5,
      w: '90%',
      h: 0.75,
      fontSize: 40,
      bold: true,
      color: 'FFFFFF',
      fill: { color: '000000', transparency: 50 },
    });
  }

  private createTwoColumnSlide(slide: any, data: Slide): void {
    // Add title
    slide.addText(data.title, {
      x: 0.5,
      y: 0.5,
      w: '90%',
      h: 0.75,
      fontSize: 32,
      bold: true,
      color: '1F4788',
    });

    // Split content into two columns
    const midPoint = Math.ceil(data.content.length / 2);
    const leftColumn = data.content.slice(0, midPoint);
    const rightColumn = data.content.slice(midPoint);

    // Left column
    const leftBullets = leftColumn.map((item) => ({
      text: item,
      options: { bullet: true, breakLine: true },
    }));

    slide.addText(leftBullets, {
      x: 0.5,
      y: 1.5,
      w: 4.5,
      h: 4.0,
      fontSize: 16,
      color: '000000',
      valign: 'top',
    });

    // Right column
    const rightBullets = rightColumn.map((item) => ({
      text: item,
      options: { bullet: true, breakLine: true },
    }));

    slide.addText(rightBullets, {
      x: 5.5,
      y: 1.5,
      w: 4.0,
      h: 4.0,
      fontSize: 16,
      color: '000000',
      valign: 'top',
    });
  }

  private createQuoteSlide(slide: any, data: Slide): void {
    const accentColor = data.accentColor?.replace('#', '') || 'F59E0B';
    const textColor = data.backgroundColor?.replace('#', '').toLowerCase().startsWith('f') ? '000000' : 'FFFFFF';

    // Large quote mark
    slide.addText('"', {
      x: 0.5,
      y: 1.0,
      w: 1.0,
      h: 1.0,
      fontSize: 120,
      bold: true,
      color: accentColor,
      transparency: 30,
    });

    // Quote content (use first content item as main quote)
    slide.addText(data.content[0] || data.title, {
      x: 1.5,
      y: 2.0,
      w: 7.5,
      h: 2.5,
      fontSize: 32,
      italic: true,
      color: textColor,
      align: 'center',
      valign: 'middle',
    });

    // Attribution (use title as attribution if we have content)
    if (data.content.length > 0) {
      slide.addText(data.title, {
        x: 1.5,
        y: 4.7,
        w: 7.5,
        h: 0.5,
        fontSize: 18,
        color: accentColor,
        align: 'right',
      });
    }
  }

  private createBigNumberSlide(slide: any, data: Slide): void {
    const accentColor = data.accentColor?.replace('#', '') || '10B981';
    const textColor = data.backgroundColor?.replace('#', '').toLowerCase().startsWith('f') ? '000000' : 'FFFFFF';

    // Extract number from first content item (or use title)
    const numberText = data.content[0] || data.title;

    // Big number
    slide.addText(numberText, {
      x: 0.5,
      y: 1.5,
      w: '90%',
      h: 2.0,
      fontSize: 96,
      bold: true,
      color: accentColor,
      align: 'center',
      valign: 'middle',
    });

    // Description (title)
    slide.addText(data.title, {
      x: 0.5,
      y: 3.8,
      w: '90%',
      h: 1.0,
      fontSize: 28,
      color: textColor,
      align: 'center',
    });

    // Additional context (remaining content)
    if (data.content.length > 1) {
      const contextText = data.content.slice(1).join(' • ');
      slide.addText(contextText, {
        x: 0.5,
        y: 5.0,
        w: '90%',
        h: 0.8,
        fontSize: 16,
        color: textColor,
        align: 'center',
      });
    }
  }

  private createConclusionSlide(slide: any, data: Slide): void {
    const accentColor = data.accentColor?.replace('#', '') || '8B5CF6';
    const textColor = data.backgroundColor?.replace('#', '').toLowerCase().startsWith('f') ? '000000' : 'FFFFFF';

    // Title
    slide.addText(data.title, {
      x: 0.5,
      y: 1.5,
      w: '90%',
      h: 1.2,
      fontSize: 44,
      bold: true,
      color: textColor,
      align: 'center',
    });

    // Key takeaways
    const bulletText = data.content.map((item) => ({
      text: item,
      options: { bullet: { code: '✓', marginPt: 10 }, breakLine: true },
    }));

    slide.addText(bulletText, {
      x: 1.5,
      y: 3.0,
      w: 7.0,
      h: 2.5,
      fontSize: 20,
      color: textColor,
      valign: 'top',
    });
  }

  async download(filename: string = 'presentation.pptx'): Promise<void> {
    try {
      await this.pptx.writeFile({ fileName: filename });
      console.log('Presentation downloaded successfully');
    } catch (error) {
      console.error('Error downloading presentation:', error);
      throw new Error(`Failed to download presentation: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  getPresentation(): PptxGenJS {
    return this.pptx;
  }
}
