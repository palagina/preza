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
  masters: {
    title: (colors: ThemeColor) => any;
    content: (colors: ThemeColor) => any;
    dark: (colors: ThemeColor) => any;
  };
}

export const THEMES: Record<string, ThemeDefinition> = {
  modern: {
    id: 'modern',
    name: 'Modern Minimal',
    colors: {
      primary: '1A1A2E',
      secondary: 'F8F9FA',
      accent: '4361EE',
      text: '16213E',
      background: 'FFFFFF',
      highlight: '7209B7'
    },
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
          // Bottom accent bar
          { rect: { x: 0, y: 6.8, w: 4, h: 0.08, fill: { color: colors.accent } } },
          // Small decorative element
          { rect: { x: 0.5, y: 6.6, w: 0.15, h: 0.15, fill: { color: colors.highlight } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          // Subtle gradient wash in corner - more visible
          { ellipse: { x: 7.5, y: 5.0, w: 4, h: 4, fill: { color: colors.accent, transparency: 92 } } },
          // Small accent dot cluster - bottom right
          { ellipse: { x: 9.2, y: 6.5, w: 0.5, h: 0.5, fill: { color: colors.accent, transparency: 50 } } },
          { ellipse: { x: 8.8, y: 6.9, w: 0.3, h: 0.3, fill: { color: colors.highlight, transparency: 40 } } },
          // Subtle top bar
          { rect: { x: 0, y: 0, w: '100%', h: 0.05, fill: { color: colors.accent } } },
          // Left accent line - thin and elegant
          { rect: { x: 0, y: 0, w: 0.1, h: '100%', fill: { color: colors.primary } } },
          // Title underline accent
          { rect: { x: 0.5, y: 1.25, w: 2.5, h: 0.05, fill: { color: colors.accent } } }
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
    name: 'Corporate Blue',
    colors: {
      primary: '1F4788',
      secondary: 'E8F2FF',
      accent: 'F59E0B',
      text: '1F2937',
      background: 'FFFFFF',
      highlight: '60A5FA'
    },
    fonts: {
      head: 'Segoe UI',
      body: 'Segoe UI Light'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          // Base gradient background - deep blue
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { type: 'gradient', gradientType: 'linear', stops: [{ color: '2B5EA8', position: 0 }, { color: colors.primary, position: 1 }] } } },
          // Large flowing curve - top right (clearly visible)
          { ellipse: { x: 5, y: -4, w: 10, h: 10, fill: { color: colors.highlight, transparency: 50 } } },
          // Accent curve - bottom left (visible)
          { ellipse: { x: -3, y: 4, w: 8, h: 8, fill: { color: '4B7DC8', transparency: 40 } } },
          // Small decorative circle
          { ellipse: { x: 8.5, y: 5.5, w: 1.5, h: 1.5, fill: { color: colors.accent, transparency: 60 } } },
          // Gold accent bar - bottom
          { rect: { x: 0, y: 6.8, w: 5, h: 0.18, fill: { color: colors.accent } } },
          // Thin gold line extension
          { rect: { x: 5, y: 6.88, w: 2.5, h: 0.06, fill: { color: colors.accent, transparency: 40 } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          // Top accent bar - bold
          { rect: { x: 0, y: 0, w: '100%', h: 0.12, fill: { color: colors.primary } } },
          // Left vertical accent bar
          { rect: { x: 0, y: 0, w: 0.12, h: '100%', fill: { color: colors.primary } } },
          // Large curve bottom right - clearly visible
          { ellipse: { x: 6.5, y: 5, w: 6, h: 6, fill: { color: colors.highlight, transparency: 75 } } },
          // Accent dot cluster - bottom right
          { ellipse: { x: 9.0, y: 6.3, w: 0.7, h: 0.7, fill: { color: colors.highlight, transparency: 50 } } },
          { ellipse: { x: 8.5, y: 6.8, w: 0.45, h: 0.45, fill: { color: colors.accent, transparency: 40 } } },
          // Title underline accent - gold
          { rect: { x: 0.5, y: 1.25, w: 3.5, h: 0.08, fill: { color: colors.accent } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: '6B7280', fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.primary },
        objects: [
          // Gradient base
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { type: 'gradient', gradientType: 'linear', stops: [{ color: '2B5EA8', position: 0 }, { color: colors.primary, position: 1 }] } } },
          // Top gold accent bar
          { rect: { x: 0, y: 0, w: '100%', h: 0.15, fill: { color: colors.accent } } },
          // Large flowing curve - bottom right (visible)
          { ellipse: { x: 5, y: 4, w: 9, h: 9, fill: { color: colors.highlight, transparency: 60 } } },
          // Accent curve - top left
          { ellipse: { x: -2, y: -2, w: 6, h: 6, fill: { color: '4B7DC8', transparency: 50 } } },
          // Small decorative circle
          { ellipse: { x: 1, y: 5.5, w: 1.2, h: 1.2, fill: { color: colors.accent, transparency: 65 } } },
          // Bottom decorative lines
          { rect: { x: 0.5, y: 6.95, w: 4, h: 0.08, fill: { color: 'FFFFFF', transparency: 50 } } },
          { rect: { x: 0.5, y: 7.12, w: 2.5, h: 0.04, fill: { color: colors.accent, transparency: 40 } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  creative: {
    id: 'creative',
    name: 'Creative Vibrant',
    colors: {
      primary: '6B46C1',
      secondary: 'F3E8FF',
      accent: 'D53F8C',
      text: '2D3748',
      background: 'FFFFFF',
      highlight: '9F7AEA'
    },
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
          { ellipse: { x: -1, y: 6, w: 4, h: 4, fill: { color: colors.highlight, transparency: 95 } } },
          { rect: { x: 0.5, y: 1.35, w: 1.5, h: 0.05, fill: { color: colors.accent } } },
          { line: { x: 0.5, y: 1.5, w: '90%', h: 0, line: { color: colors.secondary, width: 2 } } }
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
  elegant: {
    id: 'elegant',
    name: 'Elegant Dark',
    colors: {
      primary: '000000',
      secondary: '1A1A1A',
      accent: 'D4AF37', // Gold
      text: 'FFFFFF',
      background: '000000',
      highlight: '333333'
    },
    fonts: {
      head: 'Garamond',
      body: 'Georgia'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.background },
        objects: [
          // Base black background
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.background } } },
          // Subtle gradient overlay for depth
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { type: 'gradient', gradientType: 'linear', stops: [{ color: '0A0A0A', position: 0 }, { color: colors.background, position: 1 }] } } },
          // Large elegant curve - top right (gold tint)
          { ellipse: { x: 6, y: -4, w: 9, h: 9, fill: { color: colors.accent, transparency: 85 } } },
          // Accent curve - bottom left
          { ellipse: { x: -3, y: 5, w: 7, h: 7, fill: { color: colors.highlight, transparency: 60 } } },
          // Elegant gold border frame
          { rect: { x: 0.4, y: 0.4, w: 9.2, h: 6.7, line: { color: colors.accent, width: 1.5 } } },
          // Inner subtle frame
          { rect: { x: 0.55, y: 0.55, w: 8.9, h: 6.4, line: { color: colors.highlight, width: 0.5 } } },
          // Gold accent bar - bottom
          { rect: { x: 0, y: 6.9, w: 4, h: 0.12, fill: { color: colors.accent } } },
          // Small decorative dot
          { ellipse: { x: 4.2, y: 6.85, w: 0.2, h: 0.2, fill: { color: colors.accent } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: colors.background },
        objects: [
          // Base black background
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.background } } },
          // Subtle curve - bottom right
          { ellipse: { x: 7, y: 5.5, w: 5, h: 5, fill: { color: colors.highlight, transparency: 50 } } },
          // Small gold accent curve - top right
          { ellipse: { x: 8.5, y: -0.5, w: 2.5, h: 2.5, fill: { color: colors.accent, transparency: 80 } } },
          // Left gold accent bar
          { rect: { x: 0, y: 0, w: 0.12, h: '100%', fill: { color: colors.accent } } },
          // Top subtle line
          { rect: { x: 0, y: 0, w: '100%', h: 0.03, fill: { color: colors.highlight } } },
          // Title underline - gold
          { rect: { x: 0.5, y: 1.25, w: 3, h: 0.06, fill: { color: colors.accent } } },
          // Small decorative dots - bottom right
          { ellipse: { x: 9.0, y: 6.5, w: 0.5, h: 0.5, fill: { color: colors.accent, transparency: 50 } } },
          { ellipse: { x: 8.6, y: 6.9, w: 0.3, h: 0.3, fill: { color: colors.highlight, transparency: 40 } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.accent, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: '000000' },
        objects: [
          // Base black
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: '000000' } } },
          // Gradient overlay for richness
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { type: 'gradient', gradientType: 'linear', stops: [{ color: '0D0D0D', position: 0 }, { color: '000000', position: 1 }] } } },
          // Large elegant curve - bottom right
          { ellipse: { x: 5, y: 4, w: 9, h: 9, fill: { color: colors.accent, transparency: 88 } } },
          // Accent curve - top left
          { ellipse: { x: -2, y: -2, w: 6, h: 6, fill: { color: colors.highlight, transparency: 55 } } },
          // Left gold accent bar
          { rect: { x: 0, y: 0, w: 0.15, h: '100%', fill: { color: colors.accent } } },
          // Right gold accent bar
          { rect: { x: 9.85, y: 0, w: 0.15, h: '100%', fill: { color: colors.accent } } },
          // Bottom decorative line
          { rect: { x: 0.5, y: 7.0, w: 3.5, h: 0.05, fill: { color: colors.accent, transparency: 50 } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.accent, fontSize: 10 }
      })
    }
  },
  pastel_mint: {
    id: 'pastel_mint',
    name: 'Mint Fresh',
    colors: {
      primary: '2E8B57', // Sea Green (Darker)
      secondary: 'F0FFF0', // Honeydew
      accent: '3CB371', // Medium Sea Green
      text: '2F4F4F', // Dark Slate Gray
      background: 'FFFFFF',
      highlight: '98FF98' // Mint Green (Original Primary)
    },
    fonts: {
      head: 'Century Gothic',
      body: 'Calibri'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          { ellipse: { x: -2, y: -2, w: 6, h: 6, fill: { color: colors.secondary, transparency: 20 } } },
          { ellipse: { x: 8, y: 4, w: 5, h: 5, fill: { color: colors.highlight, transparency: 40 } } },
          { rect: { x: 0, y: 6.5, w: '60%', h: 0.8, fill: { color: colors.highlight, transparency: 30 }, rectRadius: 0.4 } },
          { rect: { x: 0.5, y: 0.5, w: '90%', h: '85%', line: { color: colors.secondary, width: 1, dashType: 'dash' } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          { ellipse: { x: 9, y: -1, w: 3, h: 3, fill: { color: colors.secondary } } },
          { rect: { x: 0, y: 0, w: '100%', h: 0.15, fill: { color: colors.primary } } },
          { rect: { x: 0, y: 0.15, w: '30%', h: 0.05, fill: { color: colors.accent } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.text },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.text } } },
          { ellipse: { x: 0, y: 0, w: 10, h: 5.625, fill: { type: 'gradient', gradientType: 'radial', stops: [{ color: colors.accent, position: 0 }, { color: colors.text, position: 1 }] } } },
          { rect: { x: 0, y: 0, w: '100%', h: 0.1, fill: { color: colors.primary } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  pastel_beige: {
    id: 'pastel_beige',
    name: 'Beige Minimal',
    colors: {
      primary: '8B7355', // Darker Brown
      secondary: 'FFF8F0', // Very Light Beige
      accent: 'C19A6B', // Camel Brown
      text: '3E2723', // Dark Brown
      background: 'FFFFFF', // White
      highlight: 'E8DCC8' // Light Tan
    },
    fonts: {
      head: 'Garamond',
      body: 'Arial'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          { rect: { x: 0.5, y: 0.5, w: '90%', h: '85%', line: { color: colors.highlight, width: 2 } } },
          { rect: { x: 0.7, y: 0.7, w: '86%', h: '79%', line: { color: colors.accent, width: 1 } } },
          { ellipse: { x: 8, y: 5, w: 3, h: 3, fill: { color: colors.accent, transparency: 70 } } },
          { ellipse: { x: -1, y: -1, w: 3, h: 3, fill: { color: colors.highlight, transparency: 60 } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: colors.background },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: 0.15, fill: { color: colors.primary } } },
          { rect: { x: 0, y: 0.15, w: '30%', h: 0.05, fill: { color: colors.accent } } },
          { line: { x: 0.5, y: 1.2, w: '90%', h: 0, line: { color: colors.highlight, width: 1 } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.text },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.text } } },
          { rect: { x: 0.5, y: 0.5, w: '90%', h: '85%', line: { color: colors.accent, width: 1 } } },
          { rect: { x: 0, y: 0, w: '100%', h: 0.2, fill: { color: colors.primary } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  ocean_breeze: {
    id: 'ocean_breeze',
    name: 'Ocean Breeze',
    colors: {
      primary: '0077BE', // Ocean Blue (Darker)
      secondary: 'E0FFFF', // Light Cyan
      accent: '4682B4', // Steel Blue
      text: '000080', // Navy
      background: 'F0F8FF', // Alice Blue
      highlight: '87CEEB' // Sky Blue (Original Primary)
    },
    fonts: {
      head: 'Verdana',
      body: 'Tahoma'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { type: 'gradient', gradientType: 'linear', stops: [{ color: colors.primary, position: 0 }, { color: colors.accent, position: 1 }] } } },
          { ellipse: { x: -2, y: 4, w: 6, h: 6, fill: { color: colors.highlight, transparency: 40 } } },
          { ellipse: { x: 6, y: -2, w: 6, h: 6, fill: { color: colors.secondary, transparency: 60 } } },
          { rect: { x: 0, y: 6.8, w: '100%', h: 0.7, fill: { color: colors.secondary, transparency: 70 } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: 1.2, fill: { type: 'gradient', gradientType: 'linear', stops: [{ color: colors.secondary, position: 0 }, { color: 'FFFFFF', position: 1 }] } } },
          { rect: { x: 0, y: 0, w: '100%', h: 0.1, fill: { color: colors.primary } } },
          { rect: { x: 0, y: 7.4, w: '100%', h: 0.1, fill: { color: colors.accent } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.accent },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.accent } } },
          { ellipse: { x: 0, y: 0, w: 10, h: 5.625, fill: { type: 'gradient', gradientType: 'radial', stops: [{ color: colors.primary, position: 0 }, { color: colors.accent, position: 1 }] } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  lavender_dream: {
    id: 'lavender_dream',
    name: 'Lavender Dream',
    colors: {
      primary: '7B68EE', // Medium Slate Blue (Darker)
      secondary: 'F8F8FF', // Ghost White
      accent: '9370DB', // Medium Purple
      text: '4B0082', // Indigo
      background: 'FFFFFF',
      highlight: 'E6E6FA' // Lavender (Original Primary)
    },
    fonts: {
      head: 'Candara',
      body: 'Calibri'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          { ellipse: { x: 7, y: -2, w: 5, h: 5, fill: { color: colors.highlight, transparency: 30 } } },
          { ellipse: { x: -2, y: 4, w: 5, h: 5, fill: { color: colors.highlight, transparency: 30 } } },
          { ellipse: { x: 4, y: 2, w: 2, h: 2, fill: { color: colors.secondary, transparency: 80 } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          { ellipse: { x: 9, y: 6, w: 3, h: 3, fill: { color: colors.secondary, transparency: 50 } } },
          { line: { x: 0.5, y: 1.0, w: '90%', h: 0, line: { color: colors.accent, width: 1, dashType: 'dot' } } },
          { rect: { x: 0, y: 0, w: 0.2, h: '100%', fill: { color: colors.primary, transparency: 60 } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.text },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.text } } },
          { ellipse: { x: 2, y: 2, w: 6, h: 6, fill: { color: colors.accent, transparency: 80 } } },
          { rect: { x: 0, y: 0, w: 0.1, h: '100%', fill: { color: colors.primary } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  minimal_sage: {
    id: 'minimal_sage',
    name: 'Sage Nature',
    colors: {
      primary: '556B2F', // Dark Olive Green (Darker)
      secondary: 'F0FFF0', // Honeydew
      accent: '8FBC8F', // Dark Sea Green
      text: '2F4F4F', // Dark Slate Gray
      background: 'F5FFFA', // Mint Cream
      highlight: '98FB98' // Pale Green
    },
    fonts: {
      head: 'Trebuchet MS',
      body: 'Arial'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          { rect: { x: 0, y: 0, w: '35%', h: '100%', fill: { color: colors.highlight, transparency: 20 } } },
          { rect: { x: '35%', y: 0, w: '5%', h: '100%', fill: { color: colors.accent, transparency: 60 } } },
          { ellipse: { x: 8, y: 5, w: 3, h: 3, fill: { color: colors.highlight, transparency: 70 } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          { rect: { x: 0, y: 0, w: 0.4, h: '100%', fill: { color: colors.primary } } },
          { rect: { x: 0.4, y: 0, w: 0.05, h: '100%', fill: { color: colors.accent } } },
          { rect: { x: 0, y: 0, w: '100%', h: 0.8, fill: { color: colors.secondary, transparency: 50 } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.accent },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.accent } } },
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { type: 'gradient', gradientType: 'linear', stops: [{ color: colors.accent, position: 0 }, { color: colors.text, position: 1 }] } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  dusty_rose: {
    id: 'dusty_rose',
    name: 'Dusty Rose',
    colors: {
      primary: '8B4513', // Saddle Brown (Darker)
      secondary: 'FFF0F5', // Lavender Blush
      accent: '800000', // Maroon
      text: '4A4A4A', // Dark Gray
      background: 'FFFAFA', // Snow
      highlight: 'BC8F8F' // Rosy Brown (Original Primary)
    },
    fonts: {
      head: 'Georgia',
      body: 'Arial'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          { rect: { x: 0.5, y: 0.5, w: '90%', h: '85%', line: { color: colors.secondary, width: 2 } } },
          { ellipse: { x: -1, y: -1, w: 4, h: 4, fill: { color: colors.highlight, transparency: 60 } } },
          { ellipse: { x: 8, y: 5, w: 3, h: 3, fill: { color: colors.accent, transparency: 70 } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          { line: { x: 0.5, y: 1.0, w: '90%', h: 0, line: { color: colors.primary, width: 1 } } },
          { rect: { x: 0, y: 0, w: 0.1, h: '100%', fill: { color: colors.highlight, transparency: 50 } } },
          { rect: { x: 9.9, y: 0, w: 0.1, h: '100%', fill: { color: colors.highlight, transparency: 50 } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.accent },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.accent } } },
          { rect: { x: 0.5, y: 0.5, w: '90%', h: '85%', line: { color: colors.secondary, width: 1 } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  sky_blue: {
    id: 'sky_blue',
    name: 'Sky Blue',
    colors: {
      primary: '0077BE', // Ocean Blue (Darker)
      secondary: 'F0F8FF', // Alice Blue
      accent: '4169E1', // Royal Blue
      text: '000000', // Black
      background: 'FFFFFF',
      highlight: '87CEEB' // Sky Blue (Original Primary)
    },
    fonts: {
      head: 'Calibri',
      body: 'Calibri Light'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { type: 'gradient', gradientType: 'linear', stops: [{ color: colors.primary, position: 0 }, { color: colors.accent, position: 1 }] } } },
          { rect: { x: 0, y: 5, w: '100%', h: 2.5, fill: { color: 'FFFFFF', transparency: 50 } } },
          { ellipse: { x: 1, y: 1, w: 2, h: 2, fill: { color: 'FFFFFF', transparency: 80 } } },
          { ellipse: { x: 8, y: 2, w: 1.5, h: 1.5, fill: { color: 'FFFFFF', transparency: 70 } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: 0.4, fill: { color: colors.secondary } } },
          { rect: { x: 0, y: 1.25, w: '100%', h: 0.05, fill: { color: colors.accent } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.accent },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.accent } } },
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { type: 'gradient', gradientType: 'radial', stops: [{ color: colors.highlight, position: 0 }, { color: colors.accent, position: 1 }] } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  earthy_sand: {
    id: 'earthy_sand',
    name: 'Earthy Sand',
    colors: {
      primary: '8B4513', // Saddle Brown (Darker)
      secondary: 'FAF0E6', // Linen
      accent: '8B4513', // Saddle Brown
      text: '3E2723', // Dark Brown
      background: 'FFF8DC', // Cornsilk
      highlight: 'D2B48C' // Tan (Original Primary)
    },
    fonts: {
      head: 'Verdana',
      body: 'Arial'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          { rect: { x: 0, y: 0, w: 1.5, h: '100%', fill: { color: colors.highlight } } },
          { rect: { x: 1.5, y: 0, w: 0.2, h: '100%', fill: { color: colors.accent } } },
          { rect: { x: 8, y: 6, w: 2, h: 1.5, fill: { color: colors.highlight, transparency: 40 } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          { rect: { x: 0, y: 0, w: 0.5, h: '100%', fill: { color: colors.secondary } } },
          { line: { x: 0.5, y: 0, w: 0, h: '100%', line: { color: colors.primary, width: 2 } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.text },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.text } } },
          { rect: { x: 0, y: 0, w: 0.5, h: '100%', fill: { color: colors.accent } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  soft_lilac: {
    id: 'soft_lilac',
    name: 'Soft Lilac',
    colors: {
      primary: '7B4FA1', // Rich Purple
      secondary: 'F8F5FC', // Pale Lavender
      accent: 'C77DFF', // Bright Lavender
      text: '2D2441', // Deep Plum
      background: 'FFFFFF',
      highlight: 'E0BBE4' // Light Orchid
    },
    fonts: {
      head: 'Century Gothic',
      body: 'Arial'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          // Gradient overlay
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { type: 'gradient', gradientType: 'linear', stops: [{ color: colors.primary, position: 0 }, { color: '6A3D8C', position: 100 }] } } },
          // Flowing wave shapes - left side
          { ellipse: { x: -1.5, y: 2, w: 4, h: 4, fill: { color: colors.accent, transparency: 60 } } },
          { ellipse: { x: -0.5, y: 3.5, w: 3, h: 3, fill: { color: colors.highlight, transparency: 70 } } },
          // Elegant curves - right side
          { ellipse: { x: 8.5, y: -1, w: 3.5, h: 4, fill: { color: colors.highlight, transparency: 55 } } },
          { ellipse: { x: 7.5, y: 0.5, w: 2.5, h: 3, fill: { color: colors.accent, transparency: 65 } } },
          // Bottom accent wave
          { ellipse: { x: 3, y: 6, w: 5, h: 3, fill: { color: colors.highlight, transparency: 50 } } },
          // Decorative circles
          { ellipse: { x: 9.2, y: 6.8, w: 0.4, h: 0.4, fill: { color: 'FFFFFF', transparency: 30 } } },
          { ellipse: { x: 8.8, y: 6.5, w: 0.3, h: 0.3, fill: { color: 'FFFFFF', transparency: 40 } } },
          { ellipse: { x: 9.5, y: 6.3, w: 0.25, h: 0.25, fill: { color: 'FFFFFF', transparency: 50 } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          // Curved header accent
          { ellipse: { x: -1, y: -1.5, w: 4, h: 3, fill: { color: colors.secondary, transparency: 0 } } },
          // Sophisticated corner elements
          { ellipse: { x: 9.3, y: 0.2, w: 1.2, h: 1.2, fill: { color: colors.highlight, transparency: 70 } } },
          { ellipse: { x: 9.5, y: 0.4, w: 0.8, h: 0.8, fill: { color: colors.accent, transparency: 60 } } },
          // Subtle decorative curve bottom-left
          { ellipse: { x: -0.8, y: 6.5, w: 2.5, h: 2.5, fill: { color: colors.secondary, transparency: 30 } } },
          // Accent line with gradient feel
          { rect: { x: 0.5, y: 0.95, w: 2, h: 0.05, fill: { color: colors.accent } } },
          { rect: { x: 2.5, y: 0.95, w: 1, h: 0.05, fill: { color: colors.primary, transparency: 50 } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.text },
        objects: [
          // Radial gradient overlay
          { ellipse: { x: 0, y: 0, w: '100%', h: '100%', fill: { type: 'gradient', gradientType: 'radial', stops: [{ color: '4A2C5E', position: 0 }, { color: colors.text, position: 100 }] } } },
          // Soft glowing circles
          { ellipse: { x: 1, y: 1, w: 4, h: 4, fill: { color: colors.primary, transparency: 80 } } },
          { ellipse: { x: 7, y: 4, w: 5, h: 5, fill: { color: colors.accent, transparency: 85 } } },
          { ellipse: { x: 3.5, y: 5, w: 3, h: 3, fill: { color: colors.highlight, transparency: 90 } } },
          // Light accent spots
          { ellipse: { x: 8.5, y: 1.5, w: 1, h: 1, fill: { color: colors.highlight, transparency: 70 } } },
          { ellipse: { x: 2, y: 6, w: 0.8, h: 0.8, fill: { color: colors.accent, transparency: 75 } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  peachy_keen: {
    id: 'peachy_keen',
    name: 'Peachy Keen',
    colors: {
      primary: 'D2691E', // Chocolate (Darker)
      secondary: 'FFF5EE', // Seashell
      accent: 'FF7F50', // Coral
      text: '8B4513', // Saddle Brown
      background: 'FFFFFF',
      highlight: 'FFDAB9' // Peach Puff (Original Primary)
    },
    fonts: {
      head: 'Georgia',
      body: 'Arial'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          { rect: { x: 0, y: 6, w: '100%', h: 1.5, fill: { color: colors.highlight } } },
          { ellipse: { x: 8, y: 5, w: 3, h: 3, fill: { color: colors.highlight, transparency: 50 } } },
          { rect: { x: 0, y: 5.9, w: '100%', h: 0.1, fill: { color: colors.accent } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: 0.15, fill: { color: colors.highlight } } },
          { rect: { x: 0, y: 7.35, w: '100%', h: 0.15, fill: { color: colors.primary } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.accent },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.accent } } },
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { type: 'gradient', gradientType: 'linear', stops: [{ color: colors.highlight, position: 0 }, { color: colors.accent, position: 1 }] } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  misty_grey: {
    id: 'misty_grey',
    name: 'Misty Grey',
    colors: {
      primary: '696969', // Dim Gray (Darker)
      secondary: 'F5F5F5', // White Smoke
      accent: '708090', // Slate Gray
      text: '2F4F4F', // Dark Slate Gray
      background: 'FFFFFF',
      highlight: 'D3D3D3' // Light Gray (Original Primary)
    },
    fonts: {
      head: 'Arial Black',
      body: 'Arial'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { type: 'gradient', gradientType: 'linear', stops: [{ color: colors.primary, position: 0 }, { color: colors.accent, position: 1 }] } } },
          { rect: { x: 0.5, y: 0.5, w: '90%', h: '85%', line: { color: colors.highlight, width: 1 } } },
          { rect: { x: 0, y: 6.5, w: '60%', h: 1, fill: { color: colors.highlight, transparency: 80 } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          { line: { x: 0.5, y: 1.0, w: '90%', h: 0, line: { color: colors.primary, width: 1 } } },
          { rect: { x: 0, y: 0, w: 0.2, h: '100%', fill: { color: colors.highlight } } },
          { rect: { x: 9.8, y: 0, w: 0.2, h: '100%', fill: { color: colors.highlight } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.text },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.text } } },
          { rect: { x: 0, y: 0, w: '100%', h: 0.2, fill: { color: colors.highlight } } },
          { rect: { x: 0, y: 7.3, w: '100%', h: 0.2, fill: { color: colors.highlight } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  warm_ivory: {
    id: 'warm_ivory',
    name: 'Warm Ivory',
    colors: {
      primary: '8B4513', // Saddle Brown (Darker)
      secondary: 'FDF5E6', // Old Lace
      accent: 'DAA520', // Goldenrod
      text: '5D4037', // Brown
      background: 'FFFAF0', // Floral White
      highlight: 'FFFFF0' // Ivory (Original Primary)
    },
    fonts: {
      head: 'Garamond',
      body: 'Times New Roman'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          { rect: { x: 0.5, y: 0.5, w: '90%', h: '85%', line: { color: colors.accent, width: 2 } } },
          { rect: { x: 0.7, y: 0.7, w: '86%', h: '79%', line: { color: colors.highlight, width: 1 } } },
          { rect: { x: 4.5, y: 0, w: 1, h: 2, fill: { color: colors.highlight, transparency: 80 } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: 0.1, fill: { color: colors.accent } } },
          { line: { x: 0.5, y: 1.2, w: '90%', h: 0, line: { color: colors.primary, width: 1 } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.text },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.text } } },
          { rect: { x: 0.5, y: 0.5, w: '90%', h: '85%', line: { color: colors.accent, width: 1 } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  cool_aqua: {
    id: 'cool_aqua',
    name: 'Cool Aqua',
    colors: {
      primary: '008B8B', // Dark Cyan (Darker)
      secondary: 'F0FFFF', // Azure
      accent: '00CED1', // Dark Turquoise
      text: '008080', // Teal
      background: 'FFFFFF',
      highlight: 'AFEEEE' // Pale Turquoise (Original Primary)
    },
    fonts: {
      head: 'Trebuchet MS',
      body: 'Arial'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          { ellipse: { x: -2, y: -2, w: 6, h: 6, fill: { color: colors.highlight, transparency: 40 } } },
          { ellipse: { x: 6, y: 4, w: 6, h: 6, fill: { color: colors.accent, transparency: 50 } } },
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { type: 'gradient', gradientType: 'linear', stops: [{ color: colors.primary, position: 0 }, { color: colors.accent, position: 1, transparency: 80 }] } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          { rect: { x: 0, y: 0, w: 0.2, h: '100%', fill: { color: colors.primary } } },
          { rect: { x: 0.2, y: 0, w: 0.05, h: '100%', fill: { color: colors.accent } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.text },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.text } } },
          { ellipse: { x: 0, y: 0, w: 10, h: 5.625, fill: { type: 'gradient', gradientType: 'radial', stops: [{ color: colors.accent, position: 0 }, { color: colors.text, position: 1 }] } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  vintage_paper: {
    id: 'vintage_paper',
    name: 'Vintage Paper',
    colors: {
      primary: '8B4513', // Saddle Brown (Darker)
      secondary: 'FFF8DC', // Cornsilk
      accent: '8B0000', // Dark Red
      text: '000000', // Black
      background: 'FDF5E6', // Old Lace
      highlight: 'FAEBD7' // Antique White (Original Primary)
    },
    fonts: {
      head: 'Courier New',
      body: 'Courier New'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          { rect: { x: 0.5, y: 0.5, w: '90%', h: '85%', line: { color: colors.highlight, width: 1, dashType: 'dash' } } },
          { rect: { x: 0.7, y: 0.7, w: '86%', h: '79%', line: { color: colors.secondary, width: 0.5 } } },
          { rect: { x: 0, y: 0, w: 1, h: 1, fill: { color: colors.accent } } }, // Corner accent
          { rect: { x: 9, y: 6.5, w: 1, h: 1, fill: { color: colors.accent } } } // Corner accent
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: colors.background },
        objects: [
          { line: { x: 0.5, y: 1.0, w: '90%', h: 0, line: { color: colors.text, width: 1 } } },
          { rect: { x: 0, y: 0, w: 0.1, h: '100%', fill: { color: colors.primary } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.text },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.text } } },
          { rect: { x: 0.5, y: 0.5, w: '90%', h: '85%', line: { color: colors.highlight, width: 1, dashType: 'dash' } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  blush_pink: {
    id: 'blush_pink',
    name: 'Blush Pink',
    colors: {
      primary: 'C71585', // Medium Violet Red (Darker)
      secondary: 'FFF0F5', // Lavender Blush
      accent: 'DB7093', // Pale Violet Red
      text: '800080', // Purple
      background: 'FFFFFF',
      highlight: 'FFB6C1' // Light Pink (Original Primary)
    },
    fonts: {
      head: 'Candara',
      body: 'Calibri'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          { ellipse: { x: 5, y: 2, w: 3, h: 3, fill: { color: colors.highlight, transparency: 40 } } },
          { ellipse: { x: 1, y: 5, w: 2, h: 2, fill: { color: colors.accent, transparency: 50 } } },
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { type: 'gradient', gradientType: 'linear', stops: [{ color: colors.primary, position: 0, transparency: 50 }, { color: colors.accent, position: 1 }] } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: 0.1, fill: { color: colors.highlight } } },
          { rect: { x: 0, y: 0.1, w: '100%', h: 0.02, fill: { color: colors.accent } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.accent },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.accent } } },
          { ellipse: { x: 0, y: 0, w: 10, h: 5.625, fill: { type: 'gradient', gradientType: 'radial', stops: [{ color: colors.highlight, position: 0 }, { color: colors.accent, position: 1 }] } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  lemon_chiffon: {
    id: 'lemon_chiffon',
    name: 'Lemon Chiffon',
    colors: {
      primary: 'DAA520', // Goldenrod (Darker)
      secondary: 'FFFFE0', // Light Yellow
      accent: 'FFD700', // Gold
      text: '556B2F', // Dark Olive Green
      background: 'FFFFFF',
      highlight: 'FFFACD' // Lemon Chiffon (Original Primary)
    },
    fonts: {
      head: 'Verdana',
      body: 'Arial'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          { ellipse: { x: -2, y: -2, w: 6, h: 6, fill: { color: colors.highlight } } },
          { ellipse: { x: 8, y: 4, w: 4, h: 4, fill: { color: colors.secondary, transparency: 40 } } },
          { rect: { x: 0, y: 0, w: 0.5, h: '100%', fill: { color: colors.accent } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          { line: { x: 0.5, y: 1.3, w: '90%', h: 0, line: { color: colors.accent, width: 1 } } },
          { rect: { x: 0, y: 0, w: '100%', h: 0.15, fill: { color: colors.highlight } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.text },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.text } } },
          { rect: { x: 0, y: 0, w: '100%', h: 0.5, fill: { color: colors.accent } } },
          { rect: { x: 0, y: 7, w: '100%', h: 0.5, fill: { color: colors.accent } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  ice_blue: {
    id: 'ice_blue',
    name: 'Ice Blue',
    colors: {
      primary: '4682B4', // Steel Blue (Darker)
      secondary: 'F0FFFF', // Azure
      accent: '00BFFF', // Deep Sky Blue
      text: '00008B', // Dark Blue
      background: 'FFFFFF',
      highlight: 'E0FFFF' // Light Cyan (Original Primary)
    },
    fonts: {
      head: 'Arial',
      body: 'Arial'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { type: 'gradient', gradientType: 'linear', stops: [{ color: colors.primary, position: 0 }, { color: colors.accent, position: 1 }] } } },
          { rect: { x: 0, y: 0, w: '40%', h: '100%', fill: { color: colors.highlight, transparency: 60 } } },
          { rect: { x: 2, y: 0, w: 0.2, h: '100%', fill: { color: colors.accent } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: 0.1, fill: { color: colors.accent } } },
          { rect: { x: 0, y: 0.1, w: '30%', h: 0.05, fill: { color: colors.primary } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.text },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.text } } },
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { type: 'gradient', gradientType: 'radial', stops: [{ color: colors.accent, position: 0 }, { color: colors.text, position: 1 }] } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  tea_green: {
    id: 'tea_green',
    name: 'Tea Green',
    colors: {
      primary: '2E8B57', // Sea Green (Darker)
      secondary: 'F5FFFA', // Mint Cream
      accent: '2E8B57', // Sea Green
      text: '006400', // Dark Green
      background: 'FFFFFF',
      highlight: 'F0FFF0' // Honeydew (Original Primary)
    },
    fonts: {
      head: 'Trebuchet MS',
      body: 'Arial'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          { ellipse: { x: 8, y: 5, w: 4, h: 4, fill: { color: colors.highlight, transparency: 50 } } },
          { ellipse: { x: -1, y: -1, w: 5, h: 5, fill: { color: colors.secondary, transparency: 40 } } },
          { rect: { x: 0, y: 6.5, w: '100%', h: 1, fill: { color: colors.accent, transparency: 80 } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          { rect: { x: 0, y: 0, w: 0.2, h: '100%', fill: { color: colors.highlight } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.text },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.text } } },
          { rect: { x: 0, y: 0, w: '100%', h: 0.2, fill: { color: colors.primary } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  coral_reef: {
    id: 'coral_reef',
    name: 'Coral Reef',
    colors: {
      primary: 'FF4500', // Orange Red (Darker)
      secondary: 'FFF5EE', // Seashell
      accent: 'FF6347', // Tomato
      text: '2F4F4F', // Dark Slate Gray
      background: 'FFFFFF',
      highlight: 'FF7F50' // Coral (Original Primary)
    },
    fonts: {
      head: 'Verdana',
      body: 'Tahoma'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          { rect: { x: 0, y: 0, w: 3, h: '100%', fill: { color: colors.highlight, transparency: 20 } } },
          { ellipse: { x: 2, y: 4, w: 2, h: 2, fill: { color: colors.accent, transparency: 60 } } },
          { ellipse: { x: 8, y: 1, w: 3, h: 3, fill: { color: colors.secondary, transparency: 50 } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          { rect: { x: 0, y: 0, w: 0.2, h: '100%', fill: { color: colors.highlight } } },
          { rect: { x: 0.2, y: 0, w: 0.05, h: '100%', fill: { color: colors.accent } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.text },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.text } } },
          { ellipse: { x: 0, y: 0, w: 10, h: 5.625, fill: { type: 'gradient', gradientType: 'radial', stops: [{ color: colors.accent, position: 0 }, { color: colors.text, position: 1 }] } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  },
  nordic_frost: {
    id: 'nordic_frost',
    name: 'Nordic Frost',
    colors: {
      primary: '2F4F4F', // Dark Slate Gray (Darker)
      secondary: 'F0F8FF', // Alice Blue
      accent: '708090', // Slate Gray
      text: '2F4F4F', // Dark Slate Gray
      background: 'FFFFFF',
      highlight: 'B0C4DE' // Light Steel Blue (Original Primary)
    },
    fonts: {
      head: 'Segoe UI',
      body: 'Segoe UI Light'
    },
    masters: {
      title: (colors) => ({
        title: 'MASTER_TITLE',
        background: { color: colors.primary },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.primary } } },
          { rect: { x: 0, y: 0, w: '100%', h: 0.5, fill: { color: colors.highlight } } },
          { rect: { x: 0, y: 0.5, w: '100%', h: 0.05, fill: { color: colors.accent } } },
          { rect: { x: 0, y: 7, w: '100%', h: 0.5, fill: { color: colors.highlight, transparency: 50 } } }
        ]
      }),
      content: (colors) => ({
        title: 'MASTER_CONTENT',
        background: { color: 'FFFFFF' },
        objects: [
          { line: { x: 0.5, y: 1.35, w: '90%', h: 0, line: { color: colors.accent, width: 0.5 } } },
          { rect: { x: 0, y: 0, w: '100%', h: 0.1, fill: { color: colors.highlight } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: colors.text, fontSize: 10 }
      }),
      dark: (colors) => ({
        title: 'MASTER_DARK',
        background: { color: colors.text },
        objects: [
          { rect: { x: 0, y: 0, w: '100%', h: '100%', fill: { color: colors.text } } },
          { rect: { x: 0, y: 0, w: '100%', h: 0.1, fill: { color: colors.primary } } }
        ],
        slideNumber: { x: '95%', y: '94%', color: 'FFFFFF', fontSize: 10 }
      })
    }
  }
};
