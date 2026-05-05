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
      
      expect(prompt).toContain('Generate ALL content');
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

  describe('getSystemPrompt — document mode', () => {
    it('enforces document-only sourcing when isDocument is true', () => {
      const config = { hasImages: false, imageCount: 0, isDocument: true };
      const prompt = getSystemPrompt(config);

      expect(prompt).toContain('DOCUMENT MODE');
      expect(prompt).toContain('External sources, general knowledge, and invented data are strictly forbidden');
    });

    it('does not include document-mode restriction when isDocument is false', () => {
      const config = { hasImages: false, imageCount: 0, isDocument: false };
      const prompt = getSystemPrompt(config);

      expect(prompt).not.toContain('DOCUMENT MODE');
      expect(prompt).toContain('external sources are allowed');
    });

    it('restricts Sources slide to document citations in document mode', () => {
      const config = { hasImages: false, imageCount: 0, isDocument: true };
      const prompt = getSystemPrompt(config);

      expect(prompt).toContain('List only sources explicitly mentioned in the document');
      expect(prompt).toContain('do NOT invent citations');
    });

    it('allows citing external knowledge in Sources slide when not document mode', () => {
      const config = { hasImages: false, imageCount: 0, isDocument: false };
      const prompt = getSystemPrompt(config);

      expect(prompt).toContain('If external knowledge was used, cite it');
    });

    it('isDocument defaults gracefully when not provided', () => {
      const config = { hasImages: false, imageCount: 0 };
      const prompt = getSystemPrompt(config);

      // Should not crash and should fall back to non-document behaviour
      expect(prompt).not.toContain('DOCUMENT MODE');
      expect(prompt).toContain('external sources are allowed');
    });
  });

  describe('getUserPrompt — document mode', () => {
    it('uses direct document prompt for .docx fileName', () => {
      const config = { hasImages: false, imageCount: 0, isDocument: true };
      const prompt = getUserPrompt('--- Document: report.docx ---\nSome content', config, 'report.docx');

      expect(prompt).toContain('Turn the document below into a presentation');
      expect(prompt).toContain('Base EVERY slide strictly on the document content');
      // Should NOT include generic filler instructions
      expect(prompt).not.toContain('CRITICAL CONTENT REQUIREMENTS');
    });

    it('appends image instructions in document mode with user images', () => {
      const config = { hasImages: true, imageCount: 2, isDocument: true };
      const prompt = getUserPrompt('--- Document: report.docx ---\nContent', config, 'report.docx');

      expect(prompt).toContain('2 user-uploaded images');
      expect(prompt).toContain('Use ALL of them');
    });

    it('appends stock photo instructions in document mode without user images', () => {
      const config = { hasImages: false, imageCount: 0, isDocument: true };
      const prompt = getUserPrompt('--- Document: report.docx ---\nContent', config, 'report.docx');

      expect(prompt).toContain('imageSearch');
      expect(prompt).toContain('TOPIC-SPECIFIC ENGLISH');
    });

    it('appends USER INSTRUCTIONS when user typed extra text', () => {
      const config = { hasImages: false, imageCount: 0, isDocument: true };
      // Frontend appends "USER INSTRUCTIONS: ..." to the combined text
      const text = '--- Document: report.docx ---\nContent\n\nUSER INSTRUCTIONS: focus on chapter 2';
      const prompt = getUserPrompt(text, config, 'report.docx');

      expect(prompt).toContain('USER INSTRUCTIONS: focus on chapter 2');
    });

    it('uses standard prompt when no fileName provided (plain text input)', () => {
      const config = { hasImages: false, imageCount: 0 };
      const prompt = getUserPrompt('Just some plain text', config);

      expect(prompt).toContain('CRITICAL CONTENT REQUIREMENTS');
      expect(prompt).not.toContain('Turn the document below');
    });

    it('uses document mode for .doc extension', () => {
      const config = { hasImages: false, imageCount: 0, isDocument: true };
      const prompt = getUserPrompt('Content', config, 'legacy.doc');

      expect(prompt).toContain('Turn the document below into a presentation');
    });
  });
});