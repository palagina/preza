import type { LayoutDefinition } from '../../themes';

/**
 * Helper utilities for Notes theme
 */
export class NotesThemeHelper {
  /**
   * Determine title color based on background for Notes theme
   * Dark backgrounds use orange (#eb7b3b), light backgrounds use green (#5e6031)
   */
  static getTitleColor(themeId: string, layout: LayoutDefinition): string {
    if (themeId !== 'notes') {
      return layout.titleColor;
    }
    
    // Check if background includes "_dark"
    if (layout.background.includes('_dark')) {
      return 'eb7b3b'; // HEADER_COLOR_DARK (orange for dark backgrounds)
    } else {
      return '5e6031'; // HEADER_COLOR_LIGHT (green for light backgrounds)
    }
  }

  /**
   * Determine content color based on background for Notes theme
   * Dark backgrounds use white (#FFFFFF), light backgrounds use black (#000000)
   */
  static getContentColor(themeId: string, layout: LayoutDefinition): string {
    if (themeId !== 'notes') {
      return layout.contentColor;
    }
    
    // Check if background includes "_dark"
    if (layout.background.includes('_dark')) {
      return 'FFFFFF'; // White text for dark backgrounds
    } else {
      return '000000'; // Black text for light backgrounds
    }
  }
}
