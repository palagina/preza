import type { ThemeConfig } from './types';

export const corporate: ThemeConfig = {
  id: 'corporate',
  name: 'Corporate',
  description: 'Professional business design with clean layouts',
  
  thumbnails: [
    '/themes/corporate/thumb1.png',
    '/themes/corporate/thumb2.png',
    '/themes/corporate/thumb3.png'
  ],
  
  fonts: {
    head: 'Inter, Segoe UI',
    body: 'Inter, Segoe UI'
  },
  
  colors: {
    primary: '0052CC',
    secondary: 'F4F7FA',
    accent: '00B8D9',
    text: '172B4D',
    title: '0052CC',
    background: 'FFFFFF',
    highlight: '6554C0'
  },
  
  layouts: {
    title_slide: {
      background: '#0052CC',
      titleX: 1.0,
      titleY: 2.0,
      titleW: 8.0,
      titleH: 2.0,
      titleSize: 60,
      titleBold: true,
      titleColor: 'FFFFFF',
      titleAlign: 'center',
      contentX: 1.0,
      contentY: 4.2,
      contentW: 8.0,
      contentH: 1.0,
      contentSize: 24,
      contentColor: 'F4F7FA',
      contentAlign: 'center'
    },
    
    bullet_points: {
      background: '#FFFFFF',
      titleX: 0.5,
      titleY: 0.5,
      titleW: 9.0,
      titleH: 1.0,
      titleSize: 32,
      titleBold: true,
      titleColor: '0052CC',
      titleAlign: 'left',
      contentX: 0.5,
      contentY: 2.0,
      contentW: 9.0,
      contentH: 4.3,
      contentSize: 20,
      contentColor: '172B4D',
      contentAlign: 'left'
    },
    
    two_column: {
      background: '#FFFFFF',
      titleX: 0.5,
      titleY: 0.5,
      titleW: 9.0,
      titleH: 1.0,
      titleSize: 32,
      titleBold: true,
      titleColor: '0052CC',
      titleAlign: 'center',
      contentX: 0.8,
      contentY: 2.0,
      contentW: 4.0,
      contentH: 4.3,
      contentSize: 16,
      contentColor: '172B4D',
      contentAlign: 'left'
    },
    
    quote: {
      background: '#0747A6',
      titleX: 1.5,
      titleY: 2.0,
      titleW: 7.0,
      titleH: 3.5,
      titleSize: 36,
      titleBold: true,
      titleColor: 'FFFFFF',
      titleAlign: 'center',
      contentX: 1.5,
      contentY: 4.5,
      contentW: 7.0,
      contentH: 0.6,
      contentSize: 20,
      contentColor: 'FFFFFF',
      contentAlign: 'right'
    },
    
    big_number: {
      background: '#0747A6',
      titleX: 0.5,
      titleY: 0.8,
      titleW: 9.0,
      titleH: 0.5,
      titleSize: 32,
      titleBold: true,
      titleColor: 'FFFFFF',
      titleAlign: 'center',
      contentX: 0.5,
      contentY: 1.5,
      contentW: 9.0,
      contentH: 2.5,
      contentSize: 120,
      contentColor: 'FFFFFF',
      contentAlign: 'center'
    },
    
    conclusion: {
      background: '#0747A6',
      titleX: 0.5,
      titleY: 0.5,
      titleW: 9.0,
      titleH: 1.0,
      titleSize: 32,
      titleBold: true,
      titleColor: 'FFFFFF',
      titleAlign: 'center',
      contentX: 2.0,
      contentY: 2.0,
      contentW: 6.0,
      contentH: 3.3,
      contentSize: 22,
      contentColor: 'FFFFFF',
      contentAlign: 'left'
    },
    
    image_text: {
      background: '#FFFFFF',
      titleX: 0.5,
      titleY: 0.3,
      titleW: 9.0,
      titleH: 1.0,
      titleSize: 32,
      titleBold: true,
      titleColor: '0052CC',
      titleAlign: 'left',
      imageX: 0.8,
      imageY: 1.7,
      imageW: 4.5,
      imageH: 3.5,
      contentX: 5.6,
      contentY: 2.0,
      contentW: 3.8,
      contentH: 3.0,
      contentSize: 18,
      contentColor: '172B4D',
      contentAlign: 'left'
    },
    
    image_full: {
      background: '#000000',
      titleX: 0.5,
      titleY: 4.5,
      titleW: 9.0,
      titleH: 1.0,
      titleSize: 36,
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
    
    questions: {
      background: '#FFFFFF',
      titleX: 0.5,
      titleY: 2.0,
      titleW: 9.0,
      titleH: 1.0,
      titleSize: 32,
      titleBold: true,
      titleColor: '0052CC',
      titleAlign: 'center',
      contentX: 2.0,
      contentY: 3.8,
      contentW: 6.0,
      contentH: 1.5,
      contentSize: 20,
      contentColor: '172B4D',
      contentAlign: 'center'
    }
  }
};
