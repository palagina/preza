import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getMimeType, extractBase64Data, fileToBase64, parseImage } from '../imageParser';

describe('getMimeType', () => {
  it('returns the file MIME type', () => {
    const file = new File([''], 'photo.png', { type: 'image/png' });
    expect(getMimeType(file)).toBe('image/png');
  });

  it('falls back to image/jpeg when type is empty', () => {
    const file = new File([''], 'photo');
    // File with no type defaults to empty string; getMimeType falls back
    expect(getMimeType(file)).toBe('image/jpeg');
  });
});

describe('extractBase64Data', () => {
  it('strips the data URL prefix and returns only base64 data', () => {
    const dataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==';
    expect(extractBase64Data(dataUrl)).toBe('iVBORw0KGgoAAAANSUhEUg==');
  });

  it('returns the input unchanged when there is no comma prefix', () => {
    const rawData = 'iVBORw0KGgoAAAANSUhEUg==';
    expect(extractBase64Data(rawData)).toBe('iVBORw0KGgoAAAANSUhEUg==');
  });
});

describe('fileToBase64', () => {
  it('resolves with a data URL string', async () => {
    const file = new File(['hello'], 'test.txt', { type: 'text/plain' });

    const result = await fileToBase64(file);

    expect(typeof result).toBe('string');
    expect(result).toContain('data:');
  });

  it('rejects when the reader encounters an error', async () => {
    const file = new File([''], 'test.png', { type: 'image/png' });

    // Simulate FileReader error
    const originalFileReader = global.FileReader;
    const mockFileReader = vi.fn().mockImplementation(() => ({
      readAsDataURL: function () {
        // Trigger onerror immediately
        Promise.resolve().then(() => { if (this.onerror) this.onerror(new Event('error')); });
      },
      onerror: null,
      onload: null,
    }));
    global.FileReader = mockFileReader as any;

    await expect(fileToBase64(file)).rejects.toThrow('Failed to read file');

    global.FileReader = originalFileReader;
  });
});

describe('parseImage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('throws a user-friendly error for files over 10MB', async () => {
    // Create a file stub whose .size property reports > 10MB
    const largeFile = Object.defineProperty(
      new File(['x'], 'huge.jpg', { type: 'image/jpeg' }),
      'size',
      { value: 11 * 1024 * 1024 }
    );

    await expect(parseImage(largeFile)).rejects.toThrow(/too large/);
    await expect(parseImage(largeFile)).rejects.toThrow(/10MB/);
  });

  it('includes the filename in the size error message', async () => {
    const largeFile = Object.defineProperty(
      new File(['x'], 'bigphoto.jpg', { type: 'image/jpeg' }),
      'size',
      { value: 15 * 1024 * 1024 }
    );

    await expect(parseImage(largeFile)).rejects.toThrow('bigphoto.jpg');
  });
});
