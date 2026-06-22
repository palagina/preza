import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en', changeLanguage: vi.fn() },
  }),
}));

vi.mock('../../../lib/analytics', () => ({
  trackEvent: vi.fn(),
}));

import LanguageSelector from '../LanguageSelector';
import { trackEvent } from '../../../lib/analytics';

describe('LanguageSelector', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  it('renders a select element', () => {
    render(<LanguageSelector />);
    expect(screen.getByRole('combobox')).toBeDefined();
  });

  it('has an accessible label', () => {
    render(<LanguageSelector />);
    expect(screen.getByLabelText('Select interface language')).toBeDefined();
  });

  it('renders all supported language options', () => {
    render(<LanguageSelector />);
    const options = screen.getAllByRole('option');
    // en, ru, es, de, fr, zh, ja
    expect(options.length).toBe(7);
  });

  it('triggers a change event when a different language is selected', () => {
    render(<LanguageSelector />);
    const select = screen.getByRole('combobox');
    // Just verify the event fires without throwing (the mock i18n.changeLanguage is vi.fn())
    expect(() => {
      fireEvent.change(select, { target: { value: 'ru' } });
    }).not.toThrow();
  });

  it('tracks language_changed with the chosen language', () => {
    render(<LanguageSelector />);
    const select = screen.getByRole('combobox');
    fireEvent.change(select, { target: { value: 'ru' } });
    expect(trackEvent).toHaveBeenCalledWith('language_changed', { language: 'ru' });
  });
});
