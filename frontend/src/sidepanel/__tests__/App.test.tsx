import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import App from '../App';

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
