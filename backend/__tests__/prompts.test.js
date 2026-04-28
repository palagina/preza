import { describe, it, expect } from '@jest/globals';
import {
  getSystemPrompt,
  getUserPrompt,
} from '../prompts.js';

describe('prompts', () => {
  describe('getSystemPrompt', () => {
    it('should create system prompt with no images', () => {
      const config = { hasImages: false, imageCount: 0 };
      const prompt = getSystemPrompt(config);
      
      expect(prompt).toContain('NO USER IMAGES');
      expect(prompt).toContain('JSON');
      expect(prompt).toContain('presentation');
    });

    it('should create system prompt with images', () => {
      const config = { hasImages: true, imageCount: 3 };
      const prompt = getSystemPrompt(config);
      
      expect(prompt).toContain('MUST USE ALL 3');
      expect(prompt).toContain('useImage');
    });

    it('should include slide structure instructions', () => {
      const config = { hasImages: false, imageCount: 0 };
      const prompt = getSystemPrompt(config);
      
      expect(prompt).toContain('slides');
      expect(prompt).toContain('title');
      expect(prompt).toContain('content');
    });

    it('should include layout and design instructions', () => {
      const config = { hasImages: false, imageCount: 0 };
      const prompt = getSystemPrompt(config);
      
      expect(prompt).toContain('LAYOUT TYPES');
      expect(prompt).toContain('title_and_content');
      expect(prompt).toContain('picture_with_caption');
    });

    it('should forbid light/dark duplicate slides', () => {
      const config = { hasImages: false, imageCount: 0 };
      const prompt = getSystemPrompt(config);

      expect(prompt).toContain('NEVER create two slides');
      expect(prompt).toContain('prefer the light "1_" layout');
    });

    it('should require two content items for captioned layouts', () => {
      const config = { hasImages: false, imageCount: 0 };
      const prompt = getSystemPrompt(config);

      expect(prompt).toContain('content_with_caption');
      expect(prompt).toContain('exactly 2 string items');
    });

    it('should include language rules', () => {
      const config = { hasImages: false, imageCount: 0 };
      const prompt = getSystemPrompt(config);
      
      expect(prompt).toContain('LANGUAGE: Generate ALL content');
      expect(prompt).toContain('SAME language as the input text');
    });
  });

  describe('getUserPrompt', () => {
    it('should create user prompt with text only', () => {
      const config = { hasImages: false, imageCount: 0 };
      const prompt = getUserPrompt('Create a presentation about AI', config);
      
      expect(prompt).toContain('AI');
      expect(prompt).toContain('No user images available');
    });

    it('should mention images when provided', () => {
      const config = { hasImages: true, imageCount: 2 };
      const prompt = getUserPrompt('Create a presentation', config);
      
      expect(prompt).toContain('2 user-uploaded images');
      expect(prompt).toContain('Use ALL of them');
    });

    it('should include imageSearch instructions without images', () => {
      const config = { hasImages: false, imageCount: 0 };
      const prompt = getUserPrompt('Content about climate change', config);
      
      expect(prompt).toContain('imageSearch');
      expect(prompt).toContain('TOPIC-SPECIFIC');
    });

    it('should require caption and body for captioned layouts', () => {
      const config = { hasImages: false, imageCount: 0 };
      const prompt = getUserPrompt('Content about climate change', config);

      expect(prompt).toContain('content_with_caption');
      expect(prompt).toContain('[caption, body]');
    });
  });
});
