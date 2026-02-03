import type { ThemeConfig } from './types';

// Constants for Botanical theme
const TITLE_COLOR = '6D7738';  // Olive green for titles
const TEXT_COLOR = '000000';   // Pure black for body text
const TITLE_SIZE = 32;         // Standard title font size
const CONTENT_SIZE = 16;       // Base content size (adaptive sizing: 12-24pt based on char count)

export const botanical: ThemeConfig = {
  id: 'botanical',
  name: 'Botanical Garden',
  description: 'Natural and organic design with beautiful botanical backgrounds',
  
  thumbnails: [
    '/themes/botanical/title.png',
    '/themes/botanical/basic_1.png',
    '/themes/botanical/two_column_1.png'
  ],
  
  fonts: {
    head: 'Segoe Print',
    body: 'Segoe UI'
  },
  
  colors: {
    primary: '2D5016',      // Deep forest green
    secondary: 'E8F5E1',    // Light mint
    accent: '6B8E23',       // Olive green
    text: '000000',         // Pure black (body text)
    title: '6D7738',        // Olive green (titles)
    background: 'FFFFFF',   // White
    highlight: '8FBC8F'     // Medium sea green
  },
  
  layouts: {
    // Title slide - uses title.png background
    title_slide: {
      background: '/themes/botanical/title.png',
      titleX: 2.0,
      titleY: 1.5,
      titleW: 6.0,
      titleH: 2.0,
      titleSize: 40,
      titleBold: true,
      titleColor: TITLE_COLOR,
      titleAlign: 'center',
      contentX: 2.0,
      contentY: 4.0,
      contentW: 6.0,
      contentH: 1.0,
      contentSize: CONTENT_SIZE,
      contentColor: TITLE_COLOR,
      contentAlign: 'center'
    },
    
    // Bullet points - uses basic_1.png background
    bullet_points: {
      background: '/themes/botanical/basic_1.png',
      titleX: 1.0,
      titleY: 0.5,
      titleW: 8.0,
      titleH: 0.8,
      titleSize: TITLE_SIZE,
      titleBold: true,
      titleColor: TITLE_COLOR,
      titleAlign: 'left',
      contentX: 1.2,
      contentY: 1.8,
      contentW: 8.5,
      contentH: 3.8,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left',
    },
    
    // Two column - uses two_column_1.png background
    two_column: {
      background: '/themes/botanical/two_column_1.png',
      titleX: 1.0,
      titleY: 0.5,
      titleW: 8.0,
      titleH: 0.8,
      titleSize: TITLE_SIZE,
      titleBold: true,
      titleColor: TITLE_COLOR,
      titleAlign: 'center',
      contentX: 1.2,
      contentY: 2.0,
      contentW: 2.5,
      contentH: 3.6,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left'
    },
    
    // Quote - uses half_1.png background (rotates through half_1, half_2, half_3)
    quote: {
      background: '/themes/botanical/half_1.png',
      titleX: 4.0,
      titleY: 1.0,
      titleW: 5.0,
      titleH: 3.0,
      titleSize: TITLE_SIZE,
      titleBold: true,
      titleColor: TITLE_COLOR,
      titleAlign: 'center',
      contentX: 5.0,
      contentY: 5.0,
      contentW: 4.5,
      contentH: 0.8,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'right'
    },
    
    // Big number - uses centered.png background
    big_number: {
      background: '/themes/botanical/centered.png',
      titleX: 1.0,
      titleY: 0.8,
      titleW: 8.0,
      titleH: 0.5,
      titleSize: TITLE_SIZE,
      titleBold: true,
      titleColor: TITLE_COLOR,
      titleAlign: 'center',
      contentX: 2.0,
      contentY: 2.0,
      contentW: 6.0,
      contentH: 3.0,
      contentSize: 120,
      contentColor: TITLE_COLOR,
      contentAlign: 'center'
    },
    
    // Conclusion - uses basic_4.png background
    conclusion: {
      background: '/themes/botanical/basic_4.png',
      titleX: 1.0,
      titleY: 0.8,
      titleW: 7.0,
      titleH: 0.8,
      titleSize: TITLE_SIZE,
      titleBold: true,
      titleColor: TITLE_COLOR,
      titleAlign: 'center',
      contentX: 2.5,
      contentY: 2.2,
      contentW: 5.0,
      contentH: 3.4,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left'
    },
    
    // Image with text - uses basic_1.png background
    image_text: {
      background: '/themes/botanical/basic_1.png',
      titleX: 1.0,
      titleY: 0.5,
      titleW: 8.5,
      titleH: 0.8,
      titleSize: TITLE_SIZE,
      titleBold: true,
      titleColor: TITLE_COLOR,
      titleAlign: 'left',
      imageX: 0.8,
      imageY: 1.8,
      imageW: 4.0,
      imageH: 3.0,
      contentX: 4.9,
      contentY: 1.8,
      contentW: 3.6,
      contentH: 3.5,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left'
    },
    
    // Full image - uses basic_1.png background
    image_full: {
      background: '/themes/botanical/basic_1.png',
      titleX: 1.0,
      titleY: 4.0,
      titleW: 8.0,
      titleH: 1.0,
      titleSize: TITLE_SIZE,
      titleBold: true,
      titleColor: 'FFFFFF',
      titleAlign: 'center',
      imageX: 0,
      imageY: 0,
      imageW: 10,
      imageH: 5.625,
      contentX: 0,
      contentY: 0,
      contentW: 0,
      contentH: 0,
      contentSize: 0,
      contentColor: 'FFFFFF'
    },
    
    // Questions - uses centered.png background
    questions: {
      background: '/themes/botanical/centered.png',
      titleX: 2.0,
      titleY: 2.5,
      titleW: 6.0,
      titleH: 1.0,
      titleSize: TITLE_SIZE,
      titleBold: true,
      titleColor: TITLE_COLOR,
      titleAlign: 'center',
      contentX: 2.0,
      contentY: 3.5,
      contentW: 6.0,
      contentH: 1.5,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'center'
    }
  }
};
