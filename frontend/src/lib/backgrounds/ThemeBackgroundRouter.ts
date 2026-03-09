import type { BotanicalBackgroundManager } from './BotanicalBackgroundManager';
import type { CorporateBackgroundManager } from './CorporateBackgroundManager';
import type { NotesBackgroundManager } from './NotesBackgroundManager';

/**
 * Routes slide layouts to appropriate background images for each theme.
 * Centralized logic for theme-specific background rotation.
 */
export function getRotatedBackground(
  themeId: string,
  slideLayout: string,
  botanicalBgManager: BotanicalBackgroundManager,
  corporateBgManager: CorporateBackgroundManager,
  notesBgManager: NotesBackgroundManager
): string | null {
  // Botanical theme background rotation
  if (themeId === 'botanical') {
    if (slideLayout === 'bullet_points' || slideLayout === 'image_text' || slideLayout === 'image_full') {
      return botanicalBgManager.getNextBasicBackground();
    } else if (slideLayout === 'quote' || slideLayout === 'bullet_points_half') {
      return botanicalBgManager.getNextHalfBackground();
    } else if (slideLayout === 'two_column') {
      return botanicalBgManager.getNextTwoColumnBackground();
    }
  }
  
  // Corporate theme background rotation
  if (themeId === 'corporate') {
    if (slideLayout === 'bullet_points' || slideLayout === 'bullet_points_half' || 
        slideLayout === 'quote' || slideLayout === 'big_number' || 
        slideLayout === 'conclusion' || slideLayout === 'questions' || 
        slideLayout === 'image_full') {
      return corporateBgManager.getNextBasicBackground();
    } else if (slideLayout === 'two_column') {
      return corporateBgManager.getNextTwoColumnBackground();
    } else if (slideLayout === 'image_text') {
      return corporateBgManager.getNextImageTextBackground();
    }
  }
  
  // Notes theme background rotation
  if (themeId === 'notes') {
    if (slideLayout === 'bullet_points' || slideLayout === 'bullet_points_half' || 
        slideLayout === 'quote' || slideLayout === 'big_number' || 
        slideLayout === 'conclusion' || slideLayout === 'questions' || 
        slideLayout === 'image_full' || slideLayout === 'two_column') {
      return notesBgManager.getNextBasicBackground();
    } else if (slideLayout === 'image_text') {
      return notesBgManager.getNextImageTextBackground();
    }
  }
  
  // Add more themes here as needed
  // if (themeId === 'modern') { ... }
  
  return null; // No background rotation for this theme/layout combination
}
