import type { ThemeConfig } from './types';

// Constants for Coffee Break theme
const TITLE_COLOR = '444738';           // Dark gray-green for titles
const TEXT_COLOR = '362e2b';            // Dark brown for body text
const COLOR_WHITE = 'FFFFFF';           // White for light text
const TITLE_SIZE = 36;                  // Title font size
const HEADER_SIZE = 28;                 // Header font size
const CONTENT_SIZE = 16;                // Body content size
const CONTENT_SIZE_SMALL = 12;          // Small content size (for longer text)

export const coffeeBreak: ThemeConfig = {
  id: 'coffeeBreak',
  name: 'Coffee Break',
  description: 'Minimalist modern design with neutral tones',
  
  thumbnails: [
    '/themes/coffee_break/thumbnails/1.png',
    '/themes/coffee_break/thumbnails/2.png',
    '/themes/coffee_break/thumbnails/3.png'
  ],
  
  fonts: {
    head: 'Poiret One, Century Gothic, Calibri, Arial',  // Poiret One with fallbacks
    body: 'Cabin, Helvetica Neue, Arial, sans-serif'     // Cabin with fallbacks
  },
  
  layouts: {
    title_slide: {
      background: '/themes/coffee_break/title.png',
      titleX: 1.0,
      titleY: 2.5,
      titleW: 4.0,
      titleH: 2.0,
      titleSize: 40,
      titleBold: true,
      titleColor: TITLE_COLOR,
      titleAlign: 'left',
      contentX: 1.0,
      contentY: 1.0,
      contentW: 2.7,
      contentH: 1.0,
      contentSize: 18,
      contentColor: COLOR_WHITE,
      contentAlign: 'left'
    },
    
    bullet_points: {
      background: '/themes/coffee_break/basic_1.png',
      titleX: 1.0,
      titleY: 0.5,
      titleW: 8.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: TITLE_COLOR,
      titleAlign: 'left',
      contentX: 1.0,
      contentY: 1.5,
      contentW: 8.0,
      contentH: 4.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left',
      // Coffee Break theme: smaller font for longer content
      contentSizeSmall: CONTENT_SIZE_SMALL,
      contentLengthThreshold: 400
    },

    bullet_points_half: {
      background: '/themes/coffee_break/basic_2.png',
      titleX: 1.0,
      titleY: 0.5,
      titleW: 8.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: TITLE_COLOR,
      titleAlign: 'left',
      contentX: 1.0,
      contentY: 1.5,
      contentW: 8.0,
      contentH: 4.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left',
      // Coffee Break theme: smaller font for longer content
      contentSizeSmall: CONTENT_SIZE_SMALL,
      contentLengthThreshold: 400
    },
    
    two_column: {
      background: '/themes/coffee_break/two-columns.png',
      titleX: 1.0,
      titleY: 0.5,
      titleW: 9.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: true,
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
      // Coffee Break theme: smaller font if any column has over 200 chars
      contentSizeSmall: CONTENT_SIZE_SMALL,
      contentLengthThreshold: 200
    },
    
    quote: {
      background: '/themes/coffee_break/centered.png',
      titleX: 2.0,
      titleY: 2.0,
      titleW: 6.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: COLOR_WHITE,
      titleAlign: 'center',
      contentX: 2.0,
      contentY: 3.2,
      contentW: 6.0,
      contentH: 2.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'center'
    },
    
    big_number: {
      background: '/themes/coffee_break/centered.png',
      titleX: 1.0,
      titleY: 1.0,
      titleW: 8.0,
      titleH: 0.8,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: TITLE_COLOR,
      titleAlign: 'center',
      contentX: 2.0,
      contentY: 2.3,
      contentW: 6.0,
      contentH: 2.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'center',
      bignumberColor: COLOR_WHITE,
      bignumberSize: 88
    },
    
    conclusion: {
      background: '/themes/coffee_break/basic_3.png',
      titleX: 1.0,
      titleY: 0.5,
      titleW: 8.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: true,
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
      background: '/themes/coffee_break/image_text.png',
      titleX: 1.0,
      titleY: 0.4,
      titleW: 8.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: TITLE_COLOR,
      titleAlign: 'left',
      imageX: 0.4,
      imageY: 1.7,
      imageW: 4.0,      
      imageH: 3.5,
      contentX: 5.0,
      contentY: 1.5,
      contentW: 4.5,
      contentH: 3.5,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left'
    },
    
    image_full: {
      background: '/themes/coffee_break/basic_1.png',
      titleX: 1.0,
      titleY: 2.3,
      titleW: 8.0,
      titleH: 1.0,
      titleSize: TITLE_SIZE,
      titleBold: true,
      titleColor: COLOR_WHITE,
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
      contentColor: TEXT_COLOR
    },
    
    questions: {
      background: '/themes/coffee_break/centered.png',
      titleX: 1.0,
      titleY: 2.0,
      titleW: 8.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: true,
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
