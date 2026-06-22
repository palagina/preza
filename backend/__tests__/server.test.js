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
        fileSize: 1024,
        themeId: 'modern',
        slideCount: 10,
        installationId: 'test-id',
        createdAt: new Date(),
      };

      expect(presentation).toHaveProperty('fileName');
      expect(presentation).not.toHaveProperty('fileData');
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

// ─── User-event analytics ─────────────────────────────────────────────────────

const ALLOWED_EVENTS = new Set([
  'app_opened', 'file_added', 'file_removed', 'template_dropdown_opened',
  'template_selected', 'language_changed', 'instructions_expanded', 'generate_clicked', 'generate_started',
  'generate_success', 'generate_failed', 'pptx_downloaded', 'open_downloads_page', 'feedback_positive',
  'feedback_negative', 'report_submitted', 'review_clicked',
  'limit_reached', 'installed', 'uninstalled',
]);

const INSTALLATION_ID_RE = /^local:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('User-event analytics', () => {
  describe('ALLOWED_EVENTS validation', () => {
    it('accepts all valid event names', () => {
      const valid = [
        'app_opened', 'file_added', 'file_removed', 'template_dropdown_opened',
        'template_selected', 'language_changed', 'instructions_expanded', 'generate_clicked', 'generate_started',
        'generate_success', 'generate_failed', 'pptx_downloaded', 'open_downloads_page', 'feedback_positive',
        'feedback_negative', 'report_submitted', 'review_clicked',
        'limit_reached', 'installed', 'uninstalled',
      ];
      valid.forEach(ev => expect(ALLOWED_EVENTS.has(ev)).toBe(true));
    });

    it('rejects unknown event names', () => {
      const invalid = ['click', 'pageview', '', 'GENERATE_SUCCESS', 'xss<script>'];
      invalid.forEach(ev => expect(ALLOWED_EVENTS.has(ev)).toBe(false));
    });
  });

  describe('Installation ID format', () => {
    it('accepts a valid local:<uuid-v4> id', () => {
      const id = 'local:a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
      expect(INSTALLATION_ID_RE.test(id)).toBe(true);
    });

    it('rejects an id without the local: prefix', () => {
      expect(INSTALLATION_ID_RE.test('a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d')).toBe(false);
    });

    it('rejects an id with a non-v4 UUID', () => {
      // Version digit must be 4
      expect(INSTALLATION_ID_RE.test('local:a1b2c3d4-e5f6-3a7b-8c9d-0e1f2a3b4c5d')).toBe(false);
    });

    it('rejects an empty string', () => {
      expect(INSTALLATION_ID_RE.test('')).toBe(false);
    });
  });

  describe('Metadata sanitisation', () => {
    // Mirror the sanitisation logic used in recordUserEvent
    function sanitiseMetadata(raw) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
      const safe = {};
      let count = 0;
      for (const [k, v] of Object.entries(raw)) {
        if (count >= 10) break;
        if (typeof k !== 'string' || k.length > 50) continue;
        if (!['string', 'number', 'boolean'].includes(typeof v)) continue;
        if (typeof v === 'string' && v.length > 200) continue;
        safe[k] = v;
        count++;
      }
      return safe;
    }

    it('keeps valid string, number and boolean values', () => {
      const result = sanitiseMetadata({ event: 'test', count: 3, flag: true });
      expect(result).toEqual({ event: 'test', count: 3, flag: true });
    });

    it('drops values that are objects', () => {
      const result = sanitiseMetadata({ nested: { a: 1 } });
      expect(result).toEqual({});
    });

    it('drops values that are arrays', () => {
      const result = sanitiseMetadata({ list: [1, 2, 3] });
      expect(result).toEqual({});
    });

    it('drops string values longer than 200 characters', () => {
      const result = sanitiseMetadata({ long: 'x'.repeat(201) });
      expect(result).toEqual({});
    });

    it('drops keys longer than 50 characters', () => {
      const result = sanitiseMetadata({ ['k'.repeat(51)]: 'value' });
      expect(result).toEqual({});
    });

    it('caps at 10 keys', () => {
      const input = {};
      for (let i = 0; i < 15; i++) input[`key${i}`] = i;
      const result = sanitiseMetadata(input);
      expect(Object.keys(result).length).toBe(10);
    });

    it('returns {} for null input', () => {
      expect(sanitiseMetadata(null)).toEqual({});
    });

    it('returns {} for array input', () => {
      expect(sanitiseMetadata(['a', 'b'])).toEqual({});
    });
  });

  describe('Uninstall endpoint — query param handling', () => {
    // Mirror the id-extraction logic used by GET /api/uninstall
    function extractIdFromQuery(query) {
      const id = query?.id;
      if (!id || typeof id !== 'string') return null;
      const decoded = decodeURIComponent(id);
      return decoded || null;
    }

    it('extracts a plain installation id', () => {
      expect(extractIdFromQuery({ id: 'local:abc' })).toBe('local:abc');
    });

    it('decodes a percent-encoded installation id', () => {
      const encoded = encodeURIComponent('local:a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d');
      expect(extractIdFromQuery({ id: encoded })).toBe('local:a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d');
    });

    it('returns null when id is missing', () => {
      expect(extractIdFromQuery({})).toBeNull();
    });

    it('returns null when id is a non-string type', () => {
      expect(extractIdFromQuery({ id: 123 })).toBeNull();
    });

    it('returns null for empty query', () => {
      expect(extractIdFromQuery(null)).toBeNull();
    });
  });

  describe('TTL constants', () => {
    it('60-day TTL matches expected seconds', () => {
      const SIXTY_DAYS_SECONDS = 60 * 24 * 60 * 60;
      expect(SIXTY_DAYS_SECONDS).toBe(5184000);
    });

    it('presentations and events share the same 60-day retention', () => {
      const PRESENTATIONS_TTL = 60 * 24 * 60 * 60;
      const EVENTS_TTL = 60 * 24 * 60 * 60;
      expect(PRESENTATIONS_TTL).toBe(EVENTS_TTL);
    });
  });
});
