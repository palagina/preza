import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en' },
  }),
}));

vi.mock('../../../lib/analytics', () => ({
  trackEvent: vi.fn(),
}));

import { trackEvent } from '../../../lib/analytics';
import Rating from '../Rating';

describe('Rating', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders 5 star links', () => {
    render(<Rating />);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(5);
  });

  it('each star has an accessible aria-label', () => {
    render(<Rating />);
    const links = screen.getAllByRole('link');
    links.forEach((link) => {
      expect(link.getAttribute('aria-label')).toBeTruthy();
    });
  });

  it('calls trackEvent("review_clicked") with the star number when a star is clicked', () => {
    render(<Rating />);
    const links = screen.getAllByRole('link');
    fireEvent.click(links[3]); // 4th star (index 3 = star 4)
    expect(trackEvent).toHaveBeenCalledWith('review_clicked', { stars: 4 });
  });

  it('calls onStarClick callback when a star is clicked', () => {
    const onStarClick = vi.fn();
    render(<Rating onStarClick={onStarClick} />);
    fireEvent.click(screen.getAllByRole('link')[0]);
    expect(onStarClick).toHaveBeenCalledOnce();
  });

  it('low-star links (1-3) point to the feedback form', () => {
    render(<Rating />);
    const links = screen.getAllByRole('link');
    // Stars 1, 2, 3 should link to the feedback form
    for (let i = 0; i < 3; i++) {
      expect(links[i].getAttribute('href')).toContain('forms.gle');
    }
  });

  it('high-star links (4-5) point to the Chrome Web Store review page', () => {
    render(<Rating />);
    const links = screen.getAllByRole('link');
    for (let i = 3; i < 5; i++) {
      expect(links[i].getAttribute('href')).toContain('chromewebstore.google.com');
    }
  });

  it('all external links have rel="noopener noreferrer"', () => {
    render(<Rating />);
    screen.getAllByRole('link').forEach((link) => {
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    });
  });
});
