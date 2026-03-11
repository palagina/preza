import type { ThemeConfig } from './types';

// Constants for Corporate theme
const TITLE_COLOR = 'FFFFFF';      // White for titles
const TEXT_COLOR = 'FFFFFF';       // White for body text
const TITLE_SIZE = 36;             // Title font size
const HEADER_SIZE = 28;            // Header font size (smaller than title)
const CONTENT_SIZE = 16;           // Body content size
const CONTENT_SIZE_SMALL = 12;     // Smaller body content size

export const corporate: ThemeConfig = {
  id: 'corporate',
  name: 'Corporate',
  description: 'Professional business design with clean layouts',
  
  thumbnails: [
    '/themes/corporate/thumbnails/1.png',
    '/themes/corporate/thumbnails/2.png',
    '/themes/corporate/thumbnails/3.png'
  ],
  
  fonts: {
    head: 'Century Gothic, Calibri, Arial',  // Century Gothic with fallbacks
    body: 'FreeSerif, Georgia, Times New Roman'  // Free Serif with fallbacks
  },
  
  layouts: {
    title_slide: {
      background: '/themes/corporate/title.png',
      titleX: 1.0,
      titleY: 2.0,
      titleW: 8.0,
      titleH: 2.0,
      titleSize: 54,
      titleBold: true,
      titleColor: TITLE_COLOR,
      titleAlign: 'center',
      contentX: 1.0,
      contentY: 4.2,
      contentW: 8.0,
      contentH: 1.0,
      contentSize: 22,
      contentColor: TITLE_COLOR,
      contentAlign: 'center'
    },
    
    bullet_points: {
      background: '/themes/corporate/basic_1.png',
      titleX: 0.5,
      titleY: 0.5,
      titleW: 9.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: false,
      titleColor: TITLE_COLOR,
      titleAlign: 'left',
      contentX: 0.5,
      contentY: 2.0,
      contentW: 9.0,
      contentH: 4.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left',
      // Corporate theme: smaller font for long content
      contentSizeSmall: CONTENT_SIZE_SMALL,
      contentLengthThreshold: 500,
      lineSpacingTight: 20,
      lineSpacingNormal: 18
    },

    bullet_points_half: {
      // Mapped to basic style - no half layout for corporate
      background: '/themes/corporate/basic_2.png',
      titleX: 0.5,
      titleY: 0.5,
      titleW: 9.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: false,
      titleColor: TITLE_COLOR,
      titleAlign: 'left',
      contentX: 0.5,
      contentY: 2.0,
      contentW: 9.0,
      contentH: 4.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left',
      // Corporate theme: smaller font for long content
      contentSizeSmall: CONTENT_SIZE_SMALL,
      contentLengthThreshold: 500,
      lineSpacingTight: 20,
      lineSpacingNormal: 18
    },
    
    two_column: {
      background: '/themes/corporate/two_column_1.png',
      titleX: 0.5,
      titleY: 0.5,
      titleW: 9.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: false,
      titleColor: TITLE_COLOR,
      titleAlign: 'left',
      contentX: 0.5,       // Fallback for other layouts
      contentY: 2.0,
      contentW: 4.3,
      contentH: 4.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left',
      leftColumnX: 0.5,    // Left column position
      leftColumnY: 2.0,
      leftColumnW: 4.3,    // Left column width
      leftColumnH: 4.0,
      rightColumnX: 5.2,   // Right column position
      rightColumnW: 4.3,   // Right column width
      dividerX: 5.0,       // Divider at center
      // Corporate theme: smaller font for many items
      contentSizeSmall: 14,
      contentCountThreshold: 5
    },
    
    quote: {
      // Centered layout at 60% width
      background: '/themes/corporate/basic_3.png',
      titleX: 2.0,       // Centered (60% width = 6.0, so (10-6)/2 = 2.0)
      titleY: 2.2,       // Vertically centered
      titleW: 6.0,       // 60% width
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: false,
      titleColor: TITLE_COLOR,
      titleAlign: 'center',
      contentX: 2.0,     // Centered
      contentY: 3.2,
      contentW: 6.0,     // 60% width
      contentH: 2.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'center'
    },
    
    big_number: {
      // Mapped to basic bullet-point style - no centered layout
      background: '/themes/corporate/basic_3.png',
      titleX: 2.0,
      titleY: 2.0,
      titleW: 6.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: false,
      titleColor: TITLE_COLOR,
      titleAlign: 'center',
      contentX: 2.0,
      contentY: 2.5,
      contentW: 6.0,
      contentH: 2.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left',
      bignumberColor: TITLE_COLOR,
      bignumberSize: 88
    },
    
    conclusion: {
      background: '/themes/corporate/basic_3.png',
      titleX: 0.5,
      titleY: 0.5,
      titleW: 9.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: false,  // Less bold for headers
      titleColor: TITLE_COLOR,
      titleAlign: 'left',
      contentX: 0.5,
      contentY: 2.0,
      contentW: 9.0,
      contentH: 4.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left'
    },
    
    image_text: {
      background: '/themes/corporate/image_text_1.png',
      titleX: 0.5,
      titleY: 0.4,
      titleW: 5.5,
      titleH: 0.8,
      titleSize: HEADER_SIZE,
      titleBold: false,  // Less bold for headers
      titleColor: TITLE_COLOR,
      titleAlign: 'left',
      imageX: 6.5,       // Right side (10" - 3.0" - 0.5" margin = 6.5")
      imageY: 1.3,       // Vertically centered: (5.625" - 3.0") / 2 = 1.3125"
      imageW: 3.0,      
      imageH: 3.0,
      contentX: 0.5,     // Content on left
      contentY: 1.5,
      contentW: 5.5,     // Space for content on left
      contentH: 3.5,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left'
    },
    
    image_full: {
      background: '/themes/corporate/basic_1.png',
      titleX: 0.5,
      titleY: 4.5,
      titleW: 9.0,
      titleH: 1.0,
      titleSize: TITLE_SIZE,
      titleBold: false,
      titleColor: TITLE_COLOR,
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
      contentColor: TITLE_COLOR
    },
    
    questions: {
      // Keep centered for questions slide as exception
      background: '/themes/corporate/basic_2.png',
      titleX: 1.0,
      titleY: 2.0,
      titleW: 8.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: false,  // Less bold for headers
      titleColor: TITLE_COLOR,
      titleAlign: 'center',
      contentX: 1.5,
      contentY: 3.5,
      contentW: 7.0,
      contentH: 2.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'center'
    }
  }
};
