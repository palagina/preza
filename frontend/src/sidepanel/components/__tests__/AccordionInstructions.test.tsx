import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

vi.mock('../../../lib/analytics', () => ({
  trackEvent: vi.fn(),
}));

import AccordionInstructions from '../AccordionInstructions';
import { trackEvent } from '../../../lib/analytics';

const t = (key: string) => {
  if (key === 'instructions.title') return 'How it works';
  if (key === 'instructions.description') return 'Upload a file\n• Add text';
  return key;
};

describe('AccordionInstructions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  it('renders the title', () => {
    render(<AccordionInstructions t={t as any} />);
    expect(screen.getByText('How it works')).toBeDefined();
  });

  it('is collapsed by default (aria-expanded false)', () => {
    render(<AccordionInstructions t={t as any} />);
    const button = screen.getByRole('button');
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('expands when the toggle button is clicked', () => {
    render(<AccordionInstructions t={t as any} />);
    const button = screen.getByRole('button');
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });

  it('collapses again on a second click', () => {
    render(<AccordionInstructions t={t as any} />);
    const button = screen.getByRole('button');
    fireEvent.click(button);
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('renders description lines as list items', () => {
    render(<AccordionInstructions t={t as any} />);
    // Both lines from the mock description should appear in the DOM
    expect(screen.getByText('Upload a file')).toBeDefined();
    expect(screen.getByText('Add text')).toBeDefined();
  });

  it('tracks instructions_expanded only when expanding', () => {
    render(<AccordionInstructions t={t as any} />);
    const button = screen.getByRole('button');
    fireEvent.click(button); // expand
    expect(trackEvent).toHaveBeenCalledWith('instructions_expanded');
    (trackEvent as ReturnType<typeof vi.fn>).mockClear();
    fireEvent.click(button); // collapse — should NOT track
    expect(trackEvent).not.toHaveBeenCalled();
  });
});
