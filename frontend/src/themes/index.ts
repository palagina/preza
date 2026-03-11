import { botanical } from './botanical';
import { coffeeBreak } from './coffeeBreak';
import { corporate } from './corporate';
import { evergreen } from './evergreen';
import { notes } from './notes';
import type { ThemeConfig } from './types';

// Export all theme configurations
export const THEME_CONFIGS: Record<string, ThemeConfig> = {
  botanical,
  coffeeBreak,
  corporate,
  evergreen,
  notes
  // modern, creative, nordic can be added here when ready
};

// Export types
export type { ThemeConfig, LayoutDefinition, ThemeFonts, ThemeColors } from './types';

// Helper function to get a theme by ID with fallback
export function getTheme(id: string): ThemeConfig {
  return THEME_CONFIGS[id] || THEME_CONFIGS.botanical;
}

// Get all available theme IDs
export function getAvailableThemes(): string[] {
  return Object.keys(THEME_CONFIGS);
}

// Get all theme configs as array
export function getAllThemes(): ThemeConfig[] {
  return Object.values(THEME_CONFIGS);
}
