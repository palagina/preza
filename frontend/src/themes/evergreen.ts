import type { ThemeConfig } from './types';

// Constants for Evergreen theme
const ACCENT_COLOR = '0d473f';          // Dark teal-green for accents
const TEXT_COLOR = 'FFFFFF';            // White for body text
const COLOR_WHITE = 'FFFFFF';           // White for titles
const TITLE_SIZE = 36;                  // Title font size
const HEADER_SIZE = 28;                 // Header font size
const CONTENT_SIZE = 16;                // Body content size
const CONTENT_SIZE_SMALL = 12;          // Small content size (for longer text)

export const evergreen: ThemeConfig = {
  id: 'evergreen',
  name: 'Evergreen',
  description: 'Modern gradient design with teal and peach tones',
  
  thumbnails: [
    '/themes/evergreen/thumbnails/1.png',
    '/themes/evergreen/thumbnails/2.png',
    '/themes/evergreen/thumbnails/3.png'
  ],
  
  fonts: {
    head: 'Book Antiqua, Palatino Linotype, Palatino, Georgia, Garamond, serif',  // Elegant serif font for titles
    body: 'DM Sans, Calibri, Trebuchet MS, Arial, Helvetica Neue, sans-serif'   // Modern geometric sans-serif for body text
  },
  
  layouts: {
    title_slide: {
      background: '/themes/evergreen/title.png',
      titleX: 1.0,
      titleY: 3.3,
      titleW: 6.0,
      titleH: 2.0,
      titleSize: 40,
      titleBold: true,
      titleColor: COLOR_WHITE,
      titleAlign: 'left',
      contentX: 1.0,
      contentY: 1.0,
      contentW: 3.0,
      contentH: 1.0,
      contentSize: 18,
      contentColor: COLOR_WHITE,
      contentAlign: 'left'
    },
    
    bullet_points: {
      background: '/themes/evergreen/basic_1.png',
      titleX: 1.0,
      titleY: 0.3,
      titleW: 8.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: COLOR_WHITE,
      titleAlign: 'left',
      contentX: 1.0,
      contentY: 1.5,
      contentW: 8.0,
      contentH: 4.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left',
      // Evergreen theme: smaller font for longer content
      contentSizeSmall: CONTENT_SIZE_SMALL,
      contentLengthThreshold: 400
    },

    bullet_points_half: {
      background: '/themes/evergreen/basic_2.png',
      titleX: 1.0,
      titleY: 0.3,
      titleW: 9.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: COLOR_WHITE,
      titleAlign: 'left',
      contentX: 1.0,
      contentY: 2.0,
      contentW: 9.0,
      contentH: 4.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left',
      // Evergreen theme: smaller font for longer content
      contentSizeSmall: CONTENT_SIZE_SMALL,
      contentLengthThreshold: 400
    },
    
    two_column: {
      background: '/themes/evergreen/two_column.png',
      titleX: 1.0,
      titleY: 0.3,
      titleW: 8.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: COLOR_WHITE,
      titleAlign: 'left',
      contentX: 0.5,       // Fallback for other layouts
      contentY: 2.0,
      contentW: 4.3,
      contentH: 4.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left',
      leftColumnX: 0.5,    // Left column position
      leftColumnY: 1.5,
      leftColumnW: 4.3,    // Left column width
      leftColumnH: 4.0,
      rightColumnX: 5.2,   // Right column position
      rightColumnW: 4.3,   // Right column width
      dividerX: 5.0,       // Divider at center
      // Evergreen theme: smaller font if any column has over 200 chars
      contentSizeSmall: CONTENT_SIZE_SMALL,
      contentLengthThreshold: 200
    },
    
    quote: {
      background: '/themes/evergreen/basic_1.png',
      titleX: 2.0,
      titleY: 2.0,
      titleW: 6.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: COLOR_WHITE,
      titleAlign: 'center',
      contentX: 2.0,
      contentY: 3.7,
      contentW: 6.0,
      contentH: 2.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'center'
    },
    
    big_number: {
      background: '/themes/evergreen/centered.png',
      titleX: 1.0,
      titleY: 1.5,         // Above center line
      titleW: 8.0,
      titleH: 0.8,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: ACCENT_COLOR,  // Dark teal-green
      titleAlign: 'center',
      contentX: 2.0,
      contentY: 3.3,       // Below center line
      contentW: 6.0,
      contentH: 1.5,
      contentSize: CONTENT_SIZE,
      contentColor: ACCENT_COLOR,  // Dark teal-green for text
      contentAlign: 'center',
      bignumberColor: COLOR_WHITE,  // White for the big number
      bignumberSize: 88
    },
    
    conclusion: {
      background: '/themes/evergreen/basic_3.png',
      titleX: 1.0,
      titleY: 0.3,
      titleW: 8.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: COLOR_WHITE,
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
      background: '/themes/evergreen/half.png',
      titleX: 1.5,
      titleY: 0.3,
      titleW: 7.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: ACCENT_COLOR,  // Dark teal-green title
      titleAlign: 'left',
      imageX: 0.4,         // Image on left side
      imageY: 1.7,
      imageW: 4.0,      
      imageH: 3.5,
      contentX: 5.0,
      contentY: 1.5,
      contentW: 4.5,
      contentH: 3.5,
      contentSize: CONTENT_SIZE,
      contentColor: ACCENT_COLOR,
      contentAlign: 'left'
    },
    
    image_full: {
      background: '/themes/evergreen/basic_1.png',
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
      background: '/themes/evergreen/centered.png',
      titleX: 1.0,
      titleY: 1.8,         // Above center line (was 2.0)
      titleW: 8.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: ACCENT_COLOR,  // Dark teal-green
      titleAlign: 'center',
      contentX: 1.5,
      contentY: 3.2,
      contentW: 7.0,
      contentH: 2.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'center'
    }
  }
};
