export interface ThemeColor {
  primary: string;
  secondary: string;
  accent: string;
  text: string;
  background: string;
  highlight: string;
}

export interface ThemeFonts {
  head: string;
  body: string;
}

export interface ThemeDefinition {
  id: string;
  name: string;
  colors: ThemeColor;
  fonts: ThemeFonts;
  titleTextColor: string; // Title slide text color
  masters: {
    title: (colors: ThemeColor) => any;
    content: (colors: ThemeColor) => any;
    dark: (colors: ThemeColor) => any;
  };
}

export const THEMES: Record<string, ThemeDefinition> = {
  modern: {
    id: 'modern',
    name: 'Modern',
    colors: {
      primary: '1A1A2E', //very dark blue
      secondary: 'F8F9FA', //pale grey
      accent: '4361EE', //bright blue
      text: '16213E', //very dark blue
      background: 'FFFFFF',
      highlight: '7209B7' //bright purple
    },
    titleTextColor: 'F8F9FA',
    fonts: {
      head: 'Helvetica Neue',
      body: 'Arial'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          // Full dark background
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          // Large geometric accent - diagonal stripe
          { rect: { x: 6.5, y: -1, w: 5, h: 10, rotate: 15, fill: { color: colors.accent, transparency: 85 } } },
          // Secondary diagonal
          { rect: { x: 7.5, y: -1, w: 2, h: 10, rotate: 15, fill: { color: colors.highlight, transparency: 90 } } },
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          // Large accent circle - top left corner (covering 20-30% of page)
          { ellipse: { x: -2.5, y: -5, w: 8, h: 8, fill: { color: colors.accent, transparency: 85 } } },
          // Large accent circle - bottom right corner (covering 20-30% of page)
          { ellipse: { x: 5.0, y: 3.5, w: 8, h: 8, fill: { color: colors.accent, transparency: 85 } } },
          // Left accent line - thin and elegant
          { rect: { x: 0, y: 0, w: 0.1, h: '100%', fill: { color: colors.primary } } },
        ],
        slideNumber: { x: '95%', y: '94%', color: '9CA3AF', fontSize: 9 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.primary },
        objects: [
          // Base
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          // Gradient overlay for depth
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { type: 'gradient', gradientType: 'linear', stops: [{ color: colors.primary, position: 0 }, { color: '0F0F1A', position: 1 }] } } },
          // Accent geometric shapes
          { rect: { x: -1, y: 5, w: 4, h: 4, rotate: 45, fill: { color: colors.accent, transparency: 90 } } },
          { rect: { x: 8, y: -1, w: 3, h: 3, rotate: 45, fill: { color: colors.highlight, transparency: 92 } } },
          // Top accent line
          { rect: { x: 0, y: 0, w: '100%', h: 0.04, fill: { color: colors.accent } } },
          // Bottom decorative line
          { rect: { x: 0.5, y: 7.2, w: 3, h: 0.02, fill: { color: 'FFFFFF', transparency: 70 } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 9 }
      })
    }
  },
  corporate: {
      id: 'corporate',
      name: 'Corporate',
      colors: {
        primary: '0052CC',   // Energetic Blue
        secondary: 'F4F7FA', // Soft Sky Wash
        accent: '00B8D9',    // Bright Teal/Cyan
        text: '172B4D',      // Deep Slate (Better readability than black)
        background: 'FFFFFF',
        highlight: '6554C0'  // Professional Purple accent
      },
      titleTextColor: '6554C0',
      fonts: {
        head: 'Inter, Segoe UI',
        body: 'Inter, Segoe UI'
      },
      masters: {
        title: (colors) => ({
          title: 'MASTER_TITLE',
          background: { color: colors.background },
          objects: [
            // Dynamic Background: Large vibrant "Blade"
            { rect: { x: 5, y: -2, w: 4, h: 10, rotate: 25, fill: { color: colors.primary, transparency: 85 } } },
            // Secondary overlapping "Blade" for depth
            { rect: { x: 6.5, y: -2, w: 3, h: 10, rotate: 25, fill: { color: colors.accent, transparency: 90 } } },
            // Soft Floating Orb (Top Left)
            { ellipse: { x: -1, y: -1, w: 7, h: 7, fill: { color: colors.secondary, transparency: 40 } } },
            // Abstract Geometric Focus (Bottom Right)
            { ellipse: { x: 7, y: 3, w: 5, h: 5, fill: { color: colors.highlight, transparency: 92 } } },
          ]
        }),
        content: (colors) => ({
          title: 'MASTER_CONTENT',
          background: { color: colors.background },
          objects: [
            // Soft Light Wash (Top Right)
            { ellipse: { x: 6.5, y: -5, w: 7, h: 7, fill: { color: colors.highlight, transparency: 90 } } },
            // Soft Light Wash (bottom left)
            { ellipse: { x: -4.5, y: 3, w: 7, h: 7, fill: { color: colors.highlight, transparency: 90 } } },
            // Subtle Grid Element (Top Left Corner)
            { rect: { x: 0, y: 0, w: 0.4, h: 0.08, fill: { color: colors.accent } } },
            { rect: { x: 0, y: 0, w: 0.08, h: 0.4, fill: { color: colors.accent } } }
          ],
          slideNumber: { x: '95%', y: '94%', color: colors.highlight, fontSize: 8 }
        }),
        dark: (colors) => ({
          // Even for "Dark", we use a "Deep Navy Glow" rather than flat black
          title: 'MASTER_DARK',
          background: { color: '0747A6' }, 
          objects: [
            // Base Gradient
            { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { type: 'gradient', gradientType: 'linear', stops: [{ color: '0747A6', position: 0 }, { color: '002147', position: 1 }] } } },
            // High-Energy Light Burst
            { ellipse: { x: 6, y: -2, w: 8, h: 8, fill: { color: colors.accent, transparency: 85 } } },
            // Dynamic Corner Graphic
            { rect: { x: -0.3, y: 4.0, w: 2, h: 2, rotate: 45, fill: { color: colors.highlight, transparency: 80 } } }
          ],
          slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 8 }
        })
      }
  },
  creative: {
    id: 'creative',
    name: 'Creative',
    colors: {
      primary: '6B46C1',
      secondary: 'F3E8FF',
      accent: 'D53F8C',
      text: '2D3748',
      background: 'FFFFFF',
      highlight: '9F7AEA'
    },
    titleTextColor: 'F3E8FF',
    fonts: {
      head: 'Corbel',
      body: 'Calibri'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          { ellipse: { x: -1, y: -1, w: 4, h: 4, fill: { color: colors.highlight, transparency: 20 } } },
          { ellipse: { x: 8, y: 4, w: 5, h: 5, fill: { color: colors.accent, transparency: 20 } } },
          { ellipse: { x: 6, y: -2, w: 3, h: 3, fill: { color: colors.secondary, transparency: 30 } } },
          { rect: { x: 0, y: 7, w: '100%', h: 0.5, fill: { type: 'gradient', gradientType: 'linear', stops: [{ color: colors.highlight, position: 0 }, { color: colors.accent, position: 1 }] } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          { ellipse: { x: 8.5, y: -1, w: 3, h: 3, fill: { color: colors.primary, transparency: 90 } } },
          { ellipse: { x: 4, y: 4, w: 6, h: 6, fill: { color: colors.highlight, transparency: 92 } } },
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.primary, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          { ellipse: { x: 0, y: 0, w: 10, h: 5.625, fill: { type: 'gradient', gradientType: 'radial', stops: [{ color: colors.highlight, position: 0 }, { color: colors.primary, position: 1 }] } } },
          { rect: { x: 0, y: 0, w: '100%', h: 0.1, fill: { color: colors.accent } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  nordic: {
    id: 'nordic',
    name: 'Nordic',
    colors: {
      primary: '2C5F6F', // Deep Teal Green - professional Nordic coastal
      secondary: 'E8F4F8', // Misty Nordic Sky
      accent: '4A9EAF', // Bright Teal - vibrant and engaging
      text: '1A3940', // Deep Forest Green - strong and readable
      background: 'FFFFFF',
      highlight: 'A8D5BA' // Soft Sage Green - natural Nordic touch
    },
    titleTextColor: 'E8F4F8',
    fonts: {
      head: 'Segoe UI Semibold',
      body: 'Segoe UI'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          // Base background
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          
          // Large geometric circle - top right (subtle, sophisticated)
          { ellipse: { x: '75%', y: -2, w: 4, h: 4, fill: { color: colors.accent, transparency: 15 } } },
          
          // Medium circle - bottom left
          { ellipse: { x: -1, y: '75%', w: 3, h: 3, fill: { color: colors.highlight, transparency: 12 } } },
          
          // Angular accent rectangle - top left corner
          { rect: { x: 0, y: 0, w: 0.4, h: '100%', fill: { color: colors.accent, transparency: 8 } } },
          
          // Thin accent line - elegant divider
          { rect: { x: 0.4, y: 0, w: 0.03, h: '100%', fill: { color: colors.accent, transparency: 30 } } },
          
          // Bottom accent bar
          { rect: { x: 0, y: '95%', w: '100%', h: '5%', fill: { color: colors.accent, transparency: 20 } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          // Subtle geometric accent - top right corner
          { ellipse: { x: '88%', y: -0.8, w: 2, h: 2, fill: { color: colors.highlight, transparency: 30 } } },
          
          // Small circle accent - bottom left
          { ellipse: { x: 0.5, y: '88%', w: 1.2, h: 1.2, fill: { color: colors.accent, transparency: 15 } } },
          
          // Angular shape - left side (subtle professional touch)
          { rect: { x: 0, y: '40%', w: 0.15, h: '25%', fill: { color: colors.accent, transparency: 10 } } },
          
          // Top accent strip
          { rect: { x: 0, y: 0, w: '100%', h: 0.08, fill: { color: colors.primary } } },
          { rect: { x: 0, y: 0.08, w: '100%', h: 0.02, fill: { color: colors.accent } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.text },
        objects: [
          // Base dark background
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.text } } },
          
          // Large geometric element - top right
          { ellipse: { x: '80%', y: -1.5, w: 3.5, h: 3.5, fill: { color: colors.primary, transparency: 20 } } },
          
          // Accent circle - bottom left
          { ellipse: { x: -0.5, y: '80%', w: 2.5, h: 2.5, fill: { color: colors.accent, transparency: 18 } } },
          
          // Angular accent - right side
          { rect: { x: '95%', y: 0, w: '5%', h: '100%', fill: { color: colors.accent, transparency: 15 } } },
          
          // Sophisticated top bar
          { rect: { x: 0, y: 0, w: '100%', h: 0.12, fill: { color: colors.primary } } },
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  }
};
