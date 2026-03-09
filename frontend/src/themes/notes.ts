import type { ThemeConfig } from './types';

// Constants for Notes theme
const HEADER_COLOR_LIGHT = '5e6031';      // Green for light backgrounds
const HEADER_COLOR_DARK = 'eb7b3b';       // orange for better contrast on green backgrounds
const COLOR_WHITE = 'FFFFFF'; 
const TEXT_COLOR = '000000';              // Black for all text
const TITLE_SIZE = 36;                    // Title font size
const HEADER_SIZE = 32;                   // Header font size
const CONTENT_SIZE = 16;                  // Body content size (default)
const CONTENT_SIZE_SMALL = 12;            // Small content size (for longer text)

export const notes: ThemeConfig = {
  id: 'notes',
  name: 'Notes',
  description: 'Casual handwritten style with playful fonts',
  
  thumbnails: [
    '/themes/notes/thumbnails/1.png',
    '/themes/notes/thumbnails/2.png',
    '/themes/notes/thumbnails/3.png'
  ],
  
  fonts: {
    head: 'Bradley Hand, Comic Sans MS, Brush Script MT',  // Handwritten fonts commonly available in PowerPoint
    body: 'Comic Sans MS, Bradley Hand, Arial'             // Casual fonts with Arial fallback
  },
  
  layouts: {
    title_slide: {
      background: '/themes/notes/title.png',
      titleX: 2.0,
      titleY: 1.5,
      titleW: 6.0,
      titleH: 2.0,
      titleSize: 40,
      titleBold: true,
      titleColor: HEADER_COLOR_LIGHT,
      titleAlign: 'center',
      contentX: 2.0,
      contentY: 4.0,
      contentW: 6.0,
      contentH: 1.0,
      contentSize: 18,
      contentColor: HEADER_COLOR_DARK,
      contentAlign: 'center'
    },
    
    bullet_points: {
      background: '/themes/notes/basic.png',
      titleX: 1.0,
      titleY: 0.8,
      titleW: 8.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: HEADER_COLOR_DARK,
      titleAlign: 'left',
      contentX: 1.0,
      contentY: 2.0,
      contentW: 8.0,
      contentH: 3.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left',
      // Notes theme: smaller font for longer content
      contentSizeSmall: CONTENT_SIZE_SMALL,
      contentLengthThreshold: 400
    },

    bullet_points_half: {
      background: '/themes/notes/basic.png',  // Will be rotated by background manager
      titleX: 1.0,
      titleY: 0.8,
      titleW: 8.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: HEADER_COLOR_DARK,  // Will be overridden dynamically based on actual background
      titleAlign: 'left',
      contentX: 1.0,
      contentY: 2.0,
      contentW: 8.0,
      contentH: 3.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,  // Will be overridden dynamically based on actual background
      contentAlign: 'left',
      // Notes theme: smaller font for longer content
      contentSizeSmall: CONTENT_SIZE_SMALL,
      contentLengthThreshold: 400
    },
    
    two_column: {
      background: '/themes/notes/basic.png',
      titleX: 1.0,
      titleY: 0.8,
      titleW: 8.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: HEADER_COLOR_DARK,
      titleAlign: 'left',
      contentX: 0.5,       // Fallback for other layouts
      contentY: 2.0,
      contentW: 4.3,
      contentH: 3.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left',
      leftColumnX: 0.8,    // Left column position
      leftColumnY: 2.0,
      leftColumnW: 4.3,    // Left column width
      leftColumnH: 3.0,
      rightColumnX: 5.2,   // Right column position
      rightColumnW: 4,   // Right column width
      dividerX: 5.0,       // Divider at center
      // Notes theme: smaller font if any column has over 200 chars
      contentSizeSmall: CONTENT_SIZE_SMALL,
      contentLengthThreshold: 200
    },
    
    quote: {
      background: '/themes/notes/basic_dark.png',
      titleX: 2.0,
      titleY: 2.0,
      titleW: 6.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: HEADER_COLOR_DARK,
      titleAlign: 'center',
      contentX: 2.0,
      contentY: 4.5,
      contentW: 6.0,
      contentH: 2.0,
      contentSize: CONTENT_SIZE,
      contentColor: COLOR_WHITE,
      contentAlign: 'center'
    },
    
    big_number: {
      background: '/themes/notes/basic.png',
      titleX: 1.0,
      titleY: 1.0,
      titleW: 8.0,
      titleH: 0.8,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: HEADER_COLOR_DARK,
      titleAlign: 'center',
      contentX: 2.0,
      contentY: 2.3,
      contentW: 6.0,
      contentH: 2.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'center',
      bignumberColor: HEADER_COLOR_DARK,
      bignumberSize: 88
    },
    
    conclusion: {
      background: '/themes/notes/basic_dark.png',
      titleX: 1.0,
      titleY: 0.5,
      titleW: 8.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: HEADER_COLOR_DARK,
      titleAlign: 'left',
      contentX: 1.0,
      contentY: 1.6,
      contentW: 8.0,
      contentH: 3.0,
      contentSize: CONTENT_SIZE,
      contentColor: COLOR_WHITE,
      contentAlign: 'left'
    },
    
    image_text: {
      background: '/themes/notes/image_text.png',
      titleX: 1.0,
      titleY: 1.0,
      titleW: 5.0,
      titleH: 0.8,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: HEADER_COLOR_LIGHT,
      titleAlign: 'left',
      imageX: 6.2,
      imageY: 1.6, 
      imageW: 2.5,
      imageH: 2.8,
      contentX: 1.0,
      contentY: 2.0,
      contentW: 4.5,
      contentH: 3.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left'
    },
    
    image_full: {
      background: '/themes/notes/basic.png',
      titleX: 0.5,
      titleY: 2.3,
      titleW: 9.0,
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
      background: '/themes/notes/basic_dark.png',
      titleX: 1.0,
      titleY: 2.0,
      titleW: 8.0,
      titleH: 1.0,
      titleSize: HEADER_SIZE,
      titleBold: true,
      titleColor: HEADER_COLOR_DARK,
      titleAlign: 'center',
      contentX: 1.5,
      contentY: 4.5,
      contentW: 7.0,
      contentH: 2.0,
      contentSize: CONTENT_SIZE,
      contentColor: COLOR_WHITE,
      contentAlign: 'center'
    }
  }
};
