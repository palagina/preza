import { describe, it, expect } from 'vitest';
import { THEMES } from '../themes';

describe('themes', () => {
  it('should have all required theme properties', () => {
    Object.values(THEMES).forEach((theme) => {
      expect(theme).toHaveProperty('id');
      expect(theme).toHaveProperty('name');
      expect(theme).toHaveProperty('colors');
      expect(theme).toHaveProperty('fonts');
      expect(theme).toHaveProperty('masters');

      // Check colors
      expect(theme.colors).toHaveProperty('primary');
      expect(theme.colors).toHaveProperty('secondary');
      expect(theme.colors).toHaveProperty('accent');
      expect(theme.colors).toHaveProperty('text');
      expect(theme.colors).toHaveProperty('background');
      expect(theme.colors).toHaveProperty('highlight');

      // Check fonts
      expect(theme.fonts).toHaveProperty('head');
      expect(theme.fonts).toHaveProperty('body');

      // Check masters
      expect(theme.masters).toHaveProperty('title');
      expect(theme.masters).toHaveProperty('content');
      expect(theme.masters).toHaveProperty('dark');
    });
  });

  it('should have valid hex color codes', () => {
    Object.values(THEMES).forEach((theme) => {
      Object.values(theme.colors).forEach((color) => {
        expect(color).toMatch(/^[0-9A-F]{6}$/i);
      });
    });
  });

  it('should return master slide configurations', () => {
    const theme = THEMES.modern;
    const colors = theme.colors;

    const titleMaster = theme.masters.title(colors);
    expect(titleMaster).toHaveProperty('title');
    expect(titleMaster).toHaveProperty('background');
    expect(titleMaster).toHaveProperty('objects');

    const contentMaster = theme.masters.content(colors);
    expect(contentMaster).toHaveProperty('title');
    expect(contentMaster).toHaveProperty('objects');
    expect(contentMaster).toHaveProperty('slideNumber');

    const darkMaster = theme.masters.dark(colors);
    expect(darkMaster).toHaveProperty('background');
    expect(darkMaster).toHaveProperty('objects');
  });

  it('should have unique theme IDs', () => {
    const ids = Object.values(THEMES).map((theme) => theme.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });

  it('should have at least 10 themes', () => {
    expect(Object.keys(THEMES).length).toBeGreaterThanOrEqual(10);
  });
});
