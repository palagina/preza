import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import mammoth from 'mammoth';

vi.mock('mammoth', () => ({
  default: {
    extractRawText: vi.fn(),
    convertToHtml: vi.fn(),
  },
}));

// Import after mock is hoisted
const { parseDOCX, parseDOCXWithImages } = await import('../docxParser');

// jsdom's File doesn't implement arrayBuffer — stub it globally for these tests
beforeAll(() => {
  if (!File.prototype.arrayBuffer) {
    File.prototype.arrayBuffer = function () {
      return Promise.resolve(new ArrayBuffer(0));
    };
  }
});

describe('parseDOCX', () => {
  const mockFile = new File(['content'], 'test.docx', {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns extracted text and metadata title', async () => {
    vi.mocked(mammoth.extractRawText).mockResolvedValue({ value: 'Hello World', messages: [] });

    const result = await parseDOCX(mockFile);

    expect(result.text).toBe('Hello World');
    expect(result.metadata?.title).toBe('test.docx');
  });

  it('trims leading and trailing whitespace from extracted text', async () => {
    vi.mocked(mammoth.extractRawText).mockResolvedValue({ value: '  trimmed content  ', messages: [] });

    const result = await parseDOCX(mockFile);

    expect(result.text).toBe('trimmed content');
  });

  it('throws descriptive error when mammoth fails', async () => {
    vi.mocked(mammoth.extractRawText).mockRejectedValue(new Error('invalid docx format'));

    await expect(parseDOCX(mockFile)).rejects.toThrow('Failed to parse DOCX: invalid docx format');
  });

  it('throws generic error message for non-Error rejections', async () => {
    vi.mocked(mammoth.extractRawText).mockRejectedValue('string error');

    await expect(parseDOCX(mockFile)).rejects.toThrow('Failed to parse DOCX: Unknown error');
  });
});

describe('parseDOCXWithImages', () => {
  const mockFile = new File(['content'], 'doc-with-images.docx');

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns text without images when HTML contains no img tags', async () => {
    vi.mocked(mammoth.extractRawText).mockResolvedValue({ value: 'text content', messages: [] });
    vi.mocked(mammoth.convertToHtml).mockResolvedValue({ value: '<p>text content</p>', messages: [] });

    const result = await parseDOCXWithImages(mockFile);

    expect(result.text).toBe('text content');
    expect(result.images).toBeUndefined();
  });

  it('extracts base64 image src values from HTML', async () => {
    vi.mocked(mammoth.extractRawText).mockResolvedValue({ value: 'doc text', messages: [] });
    vi.mocked(mammoth.convertToHtml).mockResolvedValue({
      value: '<p><img src="data:image/png;base64,abc123" /><img src="data:image/jpeg;base64,def456" /></p>',
      messages: [],
    });

    const result = await parseDOCXWithImages(mockFile);

    expect(result.images).toEqual([
      'data:image/png;base64,abc123',
      'data:image/jpeg;base64,def456',
    ]);
  });

  it('throws descriptive error when extraction fails', async () => {
    vi.mocked(mammoth.extractRawText).mockRejectedValue(new Error('corrupted file'));

    await expect(parseDOCXWithImages(mockFile)).rejects.toThrow('Failed to parse DOCX: corrupted file');
  });
});
