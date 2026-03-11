import type { ThemeConfig } from './types';

// Constants for Botanical theme
const TITLE_COLOR = '6D7738';  // Olive green for titles
const TEXT_COLOR = '595959';   // dark grey for body text
const TITLE_SIZE = 32;         // Standard title font size
const CONTENT_SIZE = 14;       // Base content size (adaptive sizing: 12-24pt based on char count)

export const botanical: ThemeConfig = {
  id: 'botanical',
  name: 'Botanical Garden',
  description: 'Natural and organic design with beautiful botanical backgrounds',
  
  thumbnails: [
    '/themes/botanical/thumbnails/1.png',
    '/themes/botanical/thumbnails/2.png',
    '/themes/botanical/thumbnails/3.png'
  ],
  
  fonts: {
    head: 'Segoe Print',
    body: 'Segoe UI'
  },
  
  layouts: {
    title_slide: {
      background: '/themes/botanical/title.png',
      titleX: 2.0,
      titleY: 1.5,
      titleW: 6.0,
      titleH: 2.0,
      titleSize: 40,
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
    
    bullet_points: {
      background: '/themes/botanical/basic_1.png',
      titleX: 1.0,
      titleY: 0.5,
      titleW: 8.0,
      titleH: 1,
      titleSize: TITLE_SIZE,
      titleColor: TITLE_COLOR,
      titleAlign: 'left',
      contentX: 1.0,
      contentY: 1.7,
      contentW: 8.0,
      contentH: 3.8,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left',
    },

    bullet_points_half: {
      background: '/themes/botanical/half_1.png',
      titleX: 4.5,
      titleY: 0.7,
      titleW: 4.8,
      titleH: 0.8,
      titleSize: TITLE_SIZE,
      titleColor: TITLE_COLOR,
      titleAlign: 'left',
      contentX: 4.5,
      contentY: 2.0,
      contentW: 5.0,
      contentH: 3.0,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left',
    },
    
    two_column: {
      background: '/themes/botanical/two_column_1.png',
      titleX: 1.0,
      titleY: 0.5,
      titleW: 8.0,
      titleH: 1,
      titleSize: TITLE_SIZE,
      titleColor: TITLE_COLOR,
      titleAlign: 'center',
      contentX: 1.0,         // Fallback for other layouts
      contentY: 1.7,
      contentW: 2.5,
      contentH: 3.6,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left',
      leftColumnX: 0.7,      // Left column position
      leftColumnY: 1.7,
      leftColumnW: 3.0,      // Left column width
      leftColumnH: 3.6,
      rightColumnX: 6.4,     // Right column position (default)
      rightColumnW: 3.0,     // Right column width (default)
      dividerX: 5.0          // Divider at center (default, no visible divider for botanical)
    },

    conclusion: {
      background: '/themes/botanical/basic_3.png',
      titleX: 1.0,
      titleY: 0.5,
      titleW: 8.0,
      titleH: 1,
      titleSize: TITLE_SIZE,
      titleColor: TITLE_COLOR,
      titleAlign: 'center',
      contentX: 1.5,
      contentY: 2.0,
      contentW: 7.0,
      contentH: 3.4,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left'
    },
    
    image_text: {
      background: '/themes/botanical/basic_1.png',
      titleX: 1.0,
      titleY: 0.5,
      titleW: 8.0,
      titleH: 0.8,
      titleSize: TITLE_SIZE,
      titleColor: TITLE_COLOR,
      titleAlign: 'left',
      imageX: 0.7,
      imageY: 1.7,
      imageW: 4.0,
      imageH: 3.0,
      contentX: 5,
      contentY: 1.7,
      contentW: 4,
      contentH: 3.5,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'left'
    },

    quote: {
      background: '/themes/botanical/half_1.png',
      titleX: 4.3,
      titleY: 1.0,
      titleW: 5.0,
      titleH: 3.0,
      titleSize: TITLE_SIZE,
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
    
    big_number: {
      background: '/themes/botanical/centered.png',
      titleX: 1.5,
      titleY: 3.0,
      titleW: 7.0,
      titleH: 0.6,
      titleSize: TITLE_SIZE,
      titleColor: TITLE_COLOR,
      titleAlign: 'center',
      contentX: 2.0,
      contentY: 1.0,
      contentW: 6.0,
      contentH: 1.8,
      contentSize: CONTENT_SIZE,
      contentColor: TEXT_COLOR,
      contentAlign: 'center',
      bignumberColor: 'FFFFFF',
      bignumberSize: 88
    },
    
    image_full: {
      background: '/themes/botanical/basic_1.png',
      titleX: 1.0,
      titleY: 4.0,
      titleW: 8.0,
      titleH: 1.0,
      titleSize: TITLE_SIZE,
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
    
    questions: {
      background: '/themes/botanical/centered.png',
      titleX: 2.0,
      titleY: 2.5,
      titleW: 6.0,
      titleH: 1.0,
      titleSize: TITLE_SIZE,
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
