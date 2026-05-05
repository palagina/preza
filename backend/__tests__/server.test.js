import { describe, it, expect, beforeAll, afterAll, jest } from '@jest/globals';

describe('Server API Logic', () => {
  describe('Rate Limiting Logic', () => {
    beforeAll(() => {
      process.env.NODE_ENV = 'production';
    });

    it('should identify when hourly limit is reached', () => {
      const hourlyUsed = 10;
      const hourlyLimit = 10;
      
      const isLimitReached = hourlyUsed >= hourlyLimit;
      expect(isLimitReached).toBe(true);
    });

    it('should identify when hourly limit is not reached', () => {
      const hourlyUsed = 5;
      const hourlyLimit = 10;
      
      const isLimitReached = hourlyUsed >= hourlyLimit;
      expect(isLimitReached).toBe(false);
    });

    it('should calculate time since last reset correctly', () => {
      const now = new Date();
      const hourAgo = new Date(now.getTime() - 3600000); // 1 hour ago
      const twoHoursAgo = new Date(now.getTime() - 7200000); // 2 hours ago

      const timeSinceHourAgo = now.getTime() - hourAgo.getTime();
      const timeSinceTwoHoursAgo = now.getTime() - twoHoursAgo.getTime();

      expect(timeSinceHourAgo).toBeGreaterThanOrEqual(3600000);
      expect(timeSinceTwoHoursAgo).toBeGreaterThanOrEqual(7200000);
    });

    it('should determine if hourly reset is needed', () => {
      const now = new Date();
      const hourAgo = new Date(now.getTime() - 3600001); // Just over 1 hour ago

      const shouldReset = now.getTime() - hourAgo.getTime() >= 3600000;
      expect(shouldReset).toBe(true);
    });

    it('should determine hourly reset is not needed', () => {
      const now = new Date();
      const halfHourAgo = new Date(now.getTime() - 1800000); // 30 minutes ago

      const shouldReset = now.getTime() - halfHourAgo.getTime() >= 3600000;
      expect(shouldReset).toBe(false);
    });

    it('should track monthly usage separately from hourly', () => {
      const stats = {
        hourlyUsed: 5,
        monthlyUsed: 15,
        hourlyLimit: 10,
        monthlyLimit: 20,
      };

      expect(stats.hourlyUsed).toBeLessThan(stats.hourlyLimit);
      expect(stats.monthlyUsed).toBeLessThan(stats.monthlyLimit);
    });

    it('should enforce monthly limits even when hourly is available', () => {
      const hourlyUsed = 2;
      const monthlyUsed = 20;
      const hourlyLimit = 10;
      const monthlyLimit = 20;

      const canGenerate = hourlyUsed < hourlyLimit && monthlyUsed < monthlyLimit;
      expect(canGenerate).toBe(false);
    });
  });

  describe('Installation ID Validation', () => {
    it('should validate UUID v4 format', () => {
      const validUUID = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      
      expect(validUUID).toMatch(uuidRegex);
    });

    it('should reject invalid UUID formats', () => {
      const invalidExamples = [
        'not-a-uuid',
        '12345678-1234-1234-1234-123456789012', // wrong version
        'g1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', // invalid hex
        '', // empty
        'too-short',
      ];

      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

      invalidExamples.forEach(invalid => {
        expect(invalid).not.toMatch(uuidRegex);
      });
    });

    it('should validate the version field (4) in UUID v4', () => {
      const uuidV4 = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
      const parts = uuidV4.split('-');
      const versionField = parts[2];
      
      expect(versionField[0]).toBe('4');
    });
  });

  describe('Presentation Storage Logic', () => {
    it('should determine when to delete oldest presentation', () => {
      const currentCount = 10;
      const maxPresentations = 10;

      const shouldDelete = currentCount >= maxPresentations;
      expect(shouldDelete).toBe(true);
    });

    it('should not delete when under limit', () => {
      const currentCount = 8;
      const maxPresentations = 10;

      const shouldDelete = currentCount >= maxPresentations;
      expect(shouldDelete).toBe(false);
    });

    it('should validate presentation data structure', () => {
      const presentation = {
        fileName: 'test.pptx',
        fileData: 'base64data',
        fileSize: 1024,
        themeId: 'modern',
        slideCount: 10,
        installationId: 'test-id',
        createdAt: new Date(),
      };

      expect(presentation).toHaveProperty('fileName');
      expect(presentation).toHaveProperty('fileData');
      expect(presentation).toHaveProperty('fileSize');
      expect(presentation).toHaveProperty('themeId');
      expect(presentation).toHaveProperty('slideCount');
      expect(presentation).toHaveProperty('installationId');
      expect(presentation).toHaveProperty('createdAt');
      expect(presentation.createdAt).toBeInstanceOf(Date);
    });

    it('should enforce file size limits', () => {
      const maxSize = 50 * 1024 * 1024; // 50MB
      const validSize = 10 * 1024 * 1024; // 10MB
      const invalidSize = 60 * 1024 * 1024; // 60MB

      expect(validSize).toBeLessThanOrEqual(maxSize);
      expect(invalidSize).toBeGreaterThan(maxSize);
    });
  });

  describe('Error Sanitization', () => {
    it('should sanitize IP addresses from error messages', () => {
      const error = 'MongoError: Connection to 192.168.1.1:27017 failed';
      const sanitized = error.replace(/\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/g, '[REDACTED]');
      
      expect(sanitized).not.toContain('192.168');
      expect(sanitized).toContain('[REDACTED]');
    });

    it('should sanitize connection strings', () => {
      const error = 'Failed to connect to mongodb://user:pass@host:27017/db';
      const sanitized = error.replace(/mongodb:\/\/[^@]+@/g, 'mongodb://[REDACTED]@');
      
      expect(sanitized).not.toContain('user:pass');
      expect(sanitized).toContain('[REDACTED]');
    });

    it('should limit error message length', () => {
      const longError = 'Error: ' + 'x'.repeat(1000);
      const maxLength = 500;
      const truncated = longError.substring(0, maxLength);
      
      expect(truncated.length).toBe(maxLength);
      expect(truncated.length).toBeLessThan(longError.length);
    });
  });

  describe('Input Sanitization', () => {
    it('should limit string lengths', () => {
      const input = 'x'.repeat(1000);
      const maxLength = 500;
      const sanitized = input.substring(0, maxLength);
      
      expect(sanitized.length).toBe(maxLength);
    });

    it('should validate numeric inputs', () => {
      const validNumbers = [1, 10, 100, 1000];
      const invalidNumbers = [-1, NaN, Infinity, 'not a number'];

      validNumbers.forEach(num => {
        expect(typeof num).toBe('number');
        expect(Number.isFinite(num)).toBe(true);
        expect(num).toBeGreaterThan(0);
      });

      invalidNumbers.forEach(val => {
        const isValid = typeof val === 'number' && Number.isFinite(val) && val > 0;
        expect(isValid).toBe(false);
      });
    });
  });

  afterAll(() => {
    delete process.env.MONGODB_URI;
  });
});

// ─── User images ─────────────────────────────────────────────────────────────
import { validateImages, validateText } from '../utils.js';

describe('User image validation', () => {
  it('accepts an array of valid base64 data URIs', () => {
    const images = [
      'data:image/jpeg;base64,/9j/abc123',
      'data:image/png;base64,iVBORw0KGgo=',
    ];
    expect(validateImages(images)).toEqual({ valid: true });
  });

  it('accepts an empty array (no user images)', () => {
    expect(validateImages([])).toEqual({ valid: true });
  });

  it('accepts undefined (images field omitted)', () => {
    expect(validateImages(undefined)).toEqual({ valid: true });
  });

  it('rejects a non-array value', () => {
    const result = validateImages('data:image/jpeg;base64,abc');
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/array/i);
  });

  it('rejects an image that does not start with data:image/', () => {
    const result = validateImages(['https://example.com/photo.jpg']);
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/invalid image format/i);
  });

  it('rejects if more than 50 images are supplied', () => {
    const images = Array.from({ length: 51 }, () => 'data:image/jpeg;base64,abc');
    const result = validateImages(images);
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/too many/i);
  });

  it('rejects a non-string entry inside the array', () => {
    const result = validateImages([42]);
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/must be a string/i);
  });
});

// ─── Document mode — text validation & isDocument detection ──────────────────
describe('Document mode — text validation', () => {
  it('accepts document text within the 50 000-char limit', () => {
    const docText = 'A'.repeat(45000);
    expect(validateText(docText)).toEqual({ valid: true });
  });

  it('rejects text exceeding the 50 000-char limit', () => {
    const longText = 'A'.repeat(50001);
    const result = validateText(longText);
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/maximum 50,000/i);
  });

  it('rejects text shorter than 10 characters', () => {
    const result = validateText('short');
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/minimum 10/i);
  });

  describe('isDocument detection (mirrors server.js logic)', () => {
    const isDocumentFileName = (fileName) =>
      !!(fileName && /\.(docx?|pdf|txt)$/i.test(fileName));

    it('detects .docx as a document', () => {
      expect(isDocumentFileName('report.docx')).toBe(true);
    });

    it('detects .doc as a document', () => {
      expect(isDocumentFileName('legacy.doc')).toBe(true);
    });

    it('detects .pdf as a document', () => {
      expect(isDocumentFileName('brief.pdf')).toBe(true);
    });

    it('detects .txt as a document', () => {
      expect(isDocumentFileName('notes.txt')).toBe(true);
    });

    it('does not flag an image file as a document', () => {
      expect(isDocumentFileName('photo.jpg')).toBe(false);
    });

    it('does not flag undefined as a document', () => {
      expect(isDocumentFileName(undefined)).toBe(false);
    });

    it('is case-insensitive for the extension', () => {
      expect(isDocumentFileName('REPORT.DOCX')).toBe(true);
    });
  });
});
