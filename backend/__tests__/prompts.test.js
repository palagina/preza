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
      
      expect(prompt).toContain('YOU HAVE ZERO USER-UPLOADED IMAGES');
      expect(prompt).toContain('JSON');
      expect(prompt).toContain('presentation');
    });

    it('should create system prompt with images', () => {
      const config = { hasImages: true, imageCount: 3 };
      const prompt = getSystemPrompt(config);
      
      expect(prompt).toContain('YOU HAVE 3 USER-UPLOADED IMAGES');
      expect(prompt).toContain('useImage');
    });

    it('should include slide structure instructions', () => {
      const config = { hasImages: false, imageCount: 0 };
      const prompt = getSystemPrompt(config);
      
      expect(prompt).toContain('slides');
      expect(prompt).toContain('title');
      expect(prompt).toContain('content');
    });

    it('should include theme selection instructions', () => {
      const config = { hasImages: false, imageCount: 0 };
      const prompt = getSystemPrompt(config);
      
      expect(prompt).toContain('modern');
      expect(prompt).toContain('corporate');
      expect(prompt).toContain('primaryColor');
    });

    it('should include language rules', () => {
      const config = { hasImages: false, imageCount: 0 };
      const prompt = getSystemPrompt(config);
      
      expect(prompt).toContain('CRITICAL LANGUAGE RULE');
      expect(prompt).toContain('SAME language as the input text');
    });
  });

  describe('getUserPrompt', () => {
    it('should create user prompt with text only', () => {
      const config = { hasImages: false, imageCount: 0 };
      const prompt = getUserPrompt('Create a presentation about AI', config);
      
      expect(prompt).toContain('AI');
      expect(prompt).toContain('No user-provided images');
    });

    it('should mention images when provided', () => {
      const config = { hasImages: true, imageCount: 2 };
      const prompt = getUserPrompt('Create a presentation', config);
      
      expect(prompt).toContain('2 user-uploaded images');
      expect(prompt).toContain('genuinely enhance');
    });

    it('should include imageSearch instructions without images', () => {
      const config = { hasImages: false, imageCount: 0 };
      const prompt = getUserPrompt('Content about climate change', config);
      
      expect(prompt).toContain('imageSearch');
      expect(prompt).toContain('TOPIC-SPECIFIC');
    });
  });
});
