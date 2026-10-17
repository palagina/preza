import { describe, expect, it } from '@jest/globals';
import {
  ALLOWED_EVENTS,
  sanitizeEventMetadata,
} from '../analytics.js';
import {
  attemptJSONRepair,
  encodeRFC5987ValueChars,
  getPresentationRequirements,
  isDocumentFileName,
  makeSafeDownloadBasenames,
  sanitizeErrorMessage,
  sanitizeString,
  validateImages,
  validateInstallationId,
  validateText,
} from '../utils.js';

describe('server input helpers', () => {
  describe('validateInstallationId', () => {
    it('accepts a bounded ID made of permitted characters', () => {
      expect(validateInstallationId('local:123e4567-e89b-12d3-a456-426614174000')).toBe(true);
    });

    it.each(['', 'abc', 'has.dot', 'has$dollar', 'has space', 'x'.repeat(201)])(
      'rejects an invalid ID (%s)',
      (id) => expect(validateInstallationId(id)).toBe(false)
    );

    it('rejects non-string values', () => {
      expect(validateInstallationId(null)).toBe(false);
      expect(validateInstallationId(123)).toBe(false);
    });
  });

  describe('validateText', () => {
    it('accepts valid text at the lower boundary', () => {
      expect(validateText('0123456789')).toEqual({ valid: true });
    });

    it('rejects missing, short, oversized, and unsafe text', () => {
      expect(validateText(undefined).valid).toBe(false);
      expect(validateText('short').error).toMatch(/minimum 10/i);
      expect(validateText('x'.repeat(50001)).error).toMatch(/maximum 50,000/i);
      expect(validateText('<script>alert(1)</script>').error).toMatch(/unsafe/i);
      expect(validateText('javascript:alert(1)').error).toMatch(/unsafe/i);
    });
  });

  describe('validateImages', () => {
    it('accepts an omitted image array or supported data URIs', () => {
      expect(validateImages(undefined)).toEqual({ valid: true });
      expect(validateImages([])).toEqual({ valid: true });
      expect(validateImages(['data:image/jpeg;base64,abc', 'data:image/png;base64,xyz'])).toEqual({ valid: true });
    });

    it('rejects malformed image payloads and limit violations', () => {
      expect(validateImages('not-an-array').valid).toBe(false);
      expect(validateImages([42]).error).toMatch(/string/i);
      expect(validateImages(['https://example.com/image.jpg']).error).toMatch(/format/i);
      const oversizedImage = `data:image/jpeg;base64,${'a'.repeat(15000000)}`;
      expect(validateImages([oversizedImage]).error).toMatch(/too large/i);
      expect(validateImages(Array.from({ length: 51 }, () => 'data:image/png;base64,a')).error).toMatch(/50/i);
    });
  });

  describe('isDocumentFileName', () => {
    it.each(['report.doc', 'report.docx', 'brief.pdf', 'notes.txt', 'REPORT.PDF'])(
      'recognizes %s',
      (fileName) => expect(isDocumentFileName(fileName)).toBe(true)
    );

    it.each([undefined, '', 'photo.jpg', 'presentation.pptx'])(
      'does not classify %s as a document',
      (fileName) => expect(isDocumentFileName(fileName)).toBe(false)
    );
  });

  describe('getPresentationRequirements', () => {
    it('recognizes an exact, consecutively numbered outline and its slide count', () => {
      expect(getPresentationRequirements('Slide 1: Intro\nSlide 2: Findings\nSlide 3: Close')).toEqual({
        exactOutline: true,
        outlineSlideCount: 3,
        requestedSlideCount: 3,
      });
    });

    it('does not mistake numbered document content for user outline instructions', () => {
      const input = '--- Document: report.pdf ---\n1. Finding one\n2. Finding two';
      expect(getPresentationRequirements(input, true).exactOutline).toBe(false);
    });

    it('reads outline instructions appended to document text', () => {
      const input = '--- Document: report.pdf ---\nSource text\n\nUSER INSTRUCTIONS:\n1. Intro\n2. Results';
      expect(getPresentationRequirements(input, true).outlineSlideCount).toBe(2);
    });

    it('extracts an explicit slide count when there is no outline', () => {
      expect(getPresentationRequirements('Create exactly 8 slides about energy')).toMatchObject({
        exactOutline: false,
        requestedSlideCount: 8,
      });
    });
  });
});

describe('server output helpers', () => {
  it('sanitizes strings according to production rules', () => {
    expect(sanitizeString('<Quarterly Report>.', 12)).toBe('Quarterly Re');
    expect(sanitizeString(undefined)).toBe('');
  });

  it('hides internal errors in production and exposes the message in development', () => {
    const original = process.env.NODE_ENV;
    const error = new Error('connection to internal host failed');
    try {
      process.env.NODE_ENV = 'production';
      expect(sanitizeErrorMessage(error)).toBe('An internal error occurred. Please try again later.');
      process.env.NODE_ENV = 'test';
      expect(sanitizeErrorMessage(error)).toBe('connection to internal host failed');
    } finally {
      if (original === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = original;
    }
  });

  it('repairs common malformed JSON before parsing', () => {
    const repaired = attemptJSONRepair('```json\n{"slides":[{"title":"Intro",}],}\n```');
    expect(JSON.parse(repaired)).toEqual({ slides: [{ title: 'Intro' }] });
  });

  it('ignores text or a second object after the first complete JSON object', () => {
    const trailingText = '{"slides":[{"title":"A {x}"}]}\ntext[3]: Developing (0-12 pts) {note}';
    const secondObject = '{"slides":[]}\n{"extra":true}';
    expect(JSON.parse(attemptJSONRepair(trailingText))).toEqual({ slides: [{ title: 'A {x}' }] });
    expect(JSON.parse(attemptJSONRepair(secondObject))).toEqual({ slides: [] });
  });

  it('still closes a truncated object', () => {
    expect(JSON.parse(attemptJSONRepair('{"slides":[{"title":"Cut"'))).toEqual({ slides: [{ title: 'Cut' }] });
  });

  it('creates safe ASCII and UTF-8 download names from a title', () => {
    const result = makeSafeDownloadBasenames('Quarterly / Café: Plan.');
    expect(result.asciiBaseName).toBe('Quarterly Cafe Plan');
    expect(decodeURIComponent(result.utf8BaseNameEncoded)).toBe('Quarterly Café Plan');
    expect(makeSafeDownloadBasenames('日本語').asciiBaseName).toBe('presentation');
  });

  it('encodes RFC 5987 filename characters', () => {
    expect(encodeRFC5987ValueChars("Plan (Q1)*.pptx")).toBe('Plan%20%28Q1%29%2A.pptx');
  });
});

describe('analytics helpers used by the server', () => {
  it('accepts only event names from the production allowlist', () => {
    expect(ALLOWED_EVENTS.has('generate_success')).toBe(true);
    expect(ALLOWED_EVENTS.has('uninstalled')).toBe(true);
    expect(ALLOWED_EVENTS.has('unexpected_event')).toBe(false);
  });

  it('keeps supported primitive metadata, sanitizes strings, and omits unsupported values', () => {
    expect(sanitizeEventMetadata({
      template: '  <navy>  ',
      count: 3,
      enabled: true,
      nested: { secret: 'no' },
      list: ['no'],
      notFinite: Number.NaN,
    })).toEqual({ template: 'navy', count: 3, enabled: true });
  });

  it('limits metadata to ten safe entries and rejects arrays', () => {
    const metadata = Object.fromEntries(Array.from({ length: 15 }, (_, index) => [`k${index}`, index]));
    expect(Object.keys(sanitizeEventMetadata(metadata))).toHaveLength(10);
    expect(sanitizeEventMetadata(['not', 'metadata'])).toEqual({});
  });
});
