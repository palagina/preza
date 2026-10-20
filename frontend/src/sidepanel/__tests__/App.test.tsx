import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import App from '../App';

// Mock docxParser and imageParser so we control what text/images they return
vi.mock('../../lib/docxParser', () => ({
  parseDOCXWithImages: vi.fn(),
}));
vi.mock('../../lib/imageParser', () => ({
  parseImage: vi.fn(),
}));
// Mock AIClient so no real network calls happen
vi.mock('../../lib/aiClient', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/aiClient')>()),
  AIClient: vi.fn().mockImplementation(() => ({
    generateWithTemplate: vi.fn(),
  })),
}));

import { parseDOCXWithImages } from '../../lib/docxParser';
import { parseImage } from '../../lib/imageParser';
import { AIClient } from '../../lib/aiClient';

// Mock i18n
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: {
      language: 'en',
      changeLanguage: vi.fn(),
    },
  }),
  I18nextProvider: ({ children }: any) => children,
  initReactI18next: {
    type: '3rdParty',
    init: vi.fn(),
  },
}));

// Mock fetch
global.fetch = vi.fn();

describe('App Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (global.fetch as any).mockResolvedValue({
      ok: true,
      json: async () => ({
        remaining: { hourly: 10, monthly: 20 },
        used: { hourly: 0, monthly: 0 },
        nextReset: { hourly: null, monthly: null },
      }),
    });
  });

  it('should render the main app', () => {
    render(<App />);
    
    expect(screen.getByText('app.title')).toBeDefined();
  });

  it('should disable generate button when no text input', () => {
    render(<App />);
    
    const button = screen.getByRole('button', { name: /buttons.generate/i });
    expect(button).toBeDisabled();
  });

  it('should enable generate button with text input', async () => {
    render(<App />);
    
    const textarea = screen.getByRole('textbox');
    fireEvent.change(textarea, { target: { value: 'Test presentation content' } });

    const button = screen.getByRole('button', { name: /buttons.generate/i });
    
    await waitFor(() => {
      expect(button).not.toBeDisabled();
    });
  });

  // Rate limit display is currently disabled (fetchLimits is commented out in App.tsx)
  // Rate limits are only shown after presentation generation, not on initial load
  it.skip('should show rate limit information', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/rateLimit/)).toBeDefined();
    });
  });

  it('should handle file upload', () => {
    render(<App />);
    
    const fileInput = screen.getByLabelText(/inputs.chooseFiles/);
    const file = new File(['test content'], 'test.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    fireEvent.change(fileInput, { target: { files: [file] } });

    // File should be added to the list
    expect(screen.getByText('test.docx')).toBeDefined();
  });

  it('should limit file uploads to 10', async () => {
    render(<App />);
    
    const fileInput = screen.getByLabelText(/inputs.chooseFiles/) as HTMLInputElement;
    
    // Try to add 11 files at once
    const files = Array.from({ length: 11 }, (_, i) =>
      new File([`content ${i}`], `file${i}.docx`, { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })
    );

    fireEvent.change(fileInput, { target: { files } });

    // Should show an inline error message instead of alert
    await waitFor(() => {
      expect(screen.getByText(/alerts.maxFilesExceeded/)).toBeDefined();
    });
    
    // No files should be added since we exceeded the limit
    const removeButtons = screen.queryAllByText(/inputs.removeFile/);
    expect(removeButtons.length).toBe(0);
  });
});

// ─── User document upload flow ────────────────────────────────────────────────
describe('User document upload — combinedText construction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends document text as the sole content when no typed instructions', async () => {
    const extractedText = 'Chapter 1: Introduction\nThis report covers quarterly results.';
    vi.mocked(parseDOCXWithImages).mockResolvedValue({ text: extractedText, metadata: { title: 'q1.docx' } });

    let capturedText: string | undefined;
    vi.mocked(AIClient).mockImplementation(() => ({
      generateWithTemplate: vi.fn().mockImplementation((text: string) => {
        capturedText = text;
        return Promise.resolve({ blob: new Blob(), filename: 'out.pptx' });
      }),
    }) as any);

    render(<App />);

    const fileInput = screen.getByLabelText(/inputs.chooseFiles/);
    fireEvent.change(fileInput, {
      target: {
        files: [new File(['dummy'], 'q1.docx', {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        })],
      },
    });

    const generateButton = screen.getByRole('button', { name: /buttons.generate/i });
    await waitFor(() => expect(generateButton).not.toBeDisabled());
    fireEvent.click(generateButton);

    await waitFor(() => expect(capturedText).toBeDefined());
    expect(capturedText).toContain('--- Document: q1.docx ---');
    expect(capturedText).toContain(extractedText);
    // No user-typed instructions appended
    expect(capturedText).not.toContain('USER INSTRUCTIONS:');
  });

  it('appends USER INSTRUCTIONS when user types extra text alongside a document', async () => {
    const extractedText = 'Annual report content here.';
    vi.mocked(parseDOCXWithImages).mockResolvedValue({ text: extractedText, metadata: { title: 'annual.docx' } });

    let capturedText: string | undefined;
    vi.mocked(AIClient).mockImplementation(() => ({
      generateWithTemplate: vi.fn().mockImplementation((text: string) => {
        capturedText = text;
        return Promise.resolve({ blob: new Blob(), filename: 'out.pptx' });
      }),
    }) as any);

    render(<App />);

    const fileInput = screen.getByLabelText(/inputs.chooseFiles/);
    fireEvent.change(fileInput, {
      target: {
        files: [new File(['dummy'], 'annual.docx', {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        })],
      },
    });

    const textarea = screen.getByRole('textbox');
    fireEvent.change(textarea, { target: { value: 'focus on financial highlights' } });

    const generateButton = screen.getByRole('button', { name: /buttons.generate/i });
    await waitFor(() => expect(generateButton).not.toBeDisabled());
    fireEvent.click(generateButton);

    await waitFor(() => expect(capturedText).toBeDefined());
    expect(capturedText).toContain('--- Document: annual.docx ---');
    expect(capturedText).toContain(extractedText);
    expect(capturedText).toContain('USER INSTRUCTIONS: focus on financial highlights');
  });

  it('truncates document text exceeding 45 000 chars and logs a warning', async () => {
    const longText = 'X'.repeat(50000);
    vi.mocked(parseDOCXWithImages).mockResolvedValue({ text: longText, metadata: { title: 'big.docx' } });

    let capturedText: string | undefined;
    vi.mocked(AIClient).mockImplementation(() => ({
      generateWithTemplate: vi.fn().mockImplementation((text: string) => {
        capturedText = text;
        return Promise.resolve({ blob: new Blob(), filename: 'out.pptx' });
      }),
    }) as any);

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    render(<App />);

    const fileInput = screen.getByLabelText(/inputs.chooseFiles/);
    fireEvent.change(fileInput, {
      target: {
        files: [new File(['dummy'], 'big.docx', {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        })],
      },
    });

    const generateButton = screen.getByRole('button', { name: /buttons.generate/i });
    await waitFor(() => expect(generateButton).not.toBeDisabled());
    fireEvent.click(generateButton);

    await waitFor(() => expect(capturedText).toBeDefined());
    expect(capturedText!.length).toBeLessThan(longText.length + 300); // truncated
    expect(capturedText).toContain('[Document truncated:');
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('truncated'));

    warnSpy.mockRestore();
  });
});

// ─── User image upload flow ───────────────────────────────────────────────────
describe('User image upload — images forwarded to AI client', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('passes user images to generateWithTemplate', async () => {
    const imageDataUri = 'data:image/jpeg;base64,/9j/fakedata';
    vi.mocked(parseImage).mockResolvedValue({ text: '', images: [imageDataUri] });

    let capturedImages: string[] | undefined;
    vi.mocked(AIClient).mockImplementation(() => ({
      generateWithTemplate: vi.fn().mockImplementation((_text: string, images: string[]) => {
        capturedImages = images;
        return Promise.resolve({ blob: new Blob(), filename: 'out.pptx' });
      }),
    }) as any);

    render(<App />);

    const fileInput = screen.getByLabelText(/inputs.chooseFiles/);
    fireEvent.change(fileInput, {
      target: {
        files: [new File(['img'], 'photo.jpg', { type: 'image/jpeg' })],
      },
    });

    // Image alone shouldn't enable the button (no text yet); add text first
    const textarea = screen.getByRole('textbox');
    fireEvent.change(textarea, { target: { value: 'Make a presentation about this photo' } });

    const generateButton = screen.getByRole('button', { name: /buttons.generate/i });
    await waitFor(() => expect(generateButton).not.toBeDisabled());
    fireEvent.click(generateButton);

    await waitFor(() => expect(capturedImages).toBeDefined());
    expect(capturedImages).toContain(imageDataUri);
  });

  it('passes images from a docx alongside document text', async () => {
    const embeddedImage = 'data:image/png;base64,iVBORfakedata';
    vi.mocked(parseDOCXWithImages).mockResolvedValue({
      text: 'Document with embedded image.',
      images: [embeddedImage],
      metadata: { title: 'deck.docx' },
    });

    let capturedImages: string[] | undefined;
    vi.mocked(AIClient).mockImplementation(() => ({
      generateWithTemplate: vi.fn().mockImplementation((_text: string, images: string[]) => {
        capturedImages = images;
        return Promise.resolve({ blob: new Blob(), filename: 'out.pptx' });
      }),
    }) as any);

    render(<App />);

    const fileInput = screen.getByLabelText(/inputs.chooseFiles/);
    fireEvent.change(fileInput, {
      target: {
        files: [new File(['dummy'], 'deck.docx', {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        })],
      },
    });

    const generateButton = screen.getByRole('button', { name: /buttons.generate/i });
    await waitFor(() => expect(generateButton).not.toBeDisabled());
    fireEvent.click(generateButton);

    await waitFor(() => expect(capturedImages).toBeDefined());
    expect(capturedImages).toContain(embeddedImage);
  });
});
