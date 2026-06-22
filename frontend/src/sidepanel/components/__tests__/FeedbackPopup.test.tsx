import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import '@testing-library/jest-dom';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('../../../lib/analytics', () => ({
  trackEvent: vi.fn(),
}));

vi.mock('../../../lib/config', () => ({
  BACKEND_URL: 'https://test.example.com',
}));

// Rating is rendered in a child step — mock it to keep tests simple
vi.mock('../Rating', () => ({
  default: () => <div data-testid="rating-mock" />,
}));

import { trackEvent } from '../../../lib/analytics';
import FeedbackPopup from '../FeedbackPopup';

const defaultProps = {
  presentationId: 'pres-123',
  onClose: vi.fn(),
  onStarClick: vi.fn(),
  userAlreadyRated: false,
};

describe('FeedbackPopup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
  });

  it('renders the initial question step', () => {
    render(<FeedbackPopup {...defaultProps} />);
    expect(screen.getByText('feedback.question')).toBeDefined();
    expect(screen.getByLabelText('feedback.yes')).toBeDefined();
    expect(screen.getByLabelText('feedback.no')).toBeDefined();
  });

  it('renders as a modal dialog', () => {
    render(<FeedbackPopup {...defaultProps} />);
    expect(screen.getByRole('dialog')).toBeDefined();
  });

  it('calls onClose when the backdrop is clicked', () => {
    render(<FeedbackPopup {...defaultProps} />);
    // The outer overlay div receives the click
    const overlay = screen.getByRole('dialog').parentElement!;
    fireEvent.click(overlay);
    expect(defaultProps.onClose).toHaveBeenCalled();
  });

  it('does not close when the dialog itself is clicked', () => {
    render(<FeedbackPopup {...defaultProps} />);
    fireEvent.click(screen.getByRole('dialog'));
    expect(defaultProps.onClose).not.toHaveBeenCalled();
  });

  it('calls onClose when presentationId is null and Yes is clicked', async () => {
    render(<FeedbackPopup {...defaultProps} presentationId={null} />);
    await act(async () => {
      fireEvent.click(screen.getByLabelText('feedback.yes'));
    });
    expect(defaultProps.onClose).toHaveBeenCalled();
  });

  it('calls onClose when presentationId is null and No is clicked', async () => {
    render(<FeedbackPopup {...defaultProps} presentationId={null} />);
    await act(async () => {
      fireEvent.click(screen.getByLabelText('feedback.no'));
    });
    expect(defaultProps.onClose).toHaveBeenCalled();
  });

  it('tracks feedback_positive event when Yes is clicked', async () => {
    render(<FeedbackPopup {...defaultProps} />);
    await act(async () => {
      fireEvent.click(screen.getByLabelText('feedback.yes'));
    });
    expect(trackEvent).toHaveBeenCalledWith('feedback_positive');
  });

  it('moves to rating step after Yes when user has not rated yet', async () => {
    render(<FeedbackPopup {...defaultProps} userAlreadyRated={false} />);
    await act(async () => {
      fireEvent.click(screen.getByLabelText('feedback.yes'));
    });
    await waitFor(() => {
      expect(screen.getByTestId('rating-mock')).toBeDefined();
    });
  });

  it('moves to thank-you step after Yes when user already rated', async () => {
    render(<FeedbackPopup {...defaultProps} userAlreadyRated={true} />);
    await act(async () => {
      fireEvent.click(screen.getByLabelText('feedback.yes'));
    });
    await waitFor(() => {
      expect(screen.getByText('feedback.thankYou')).toBeDefined();
    });
  });

  it('tracks feedback_negative event when No is clicked', async () => {
    render(<FeedbackPopup {...defaultProps} />);
    await act(async () => {
      fireEvent.click(screen.getByLabelText('feedback.no'));
    });
    expect(trackEvent).toHaveBeenCalledWith('feedback_negative');
  });

  it('moves to negative-feedback step after No is clicked', async () => {
    render(<FeedbackPopup {...defaultProps} />);
    await act(async () => {
      fireEvent.click(screen.getByLabelText('feedback.no'));
    });
    await waitFor(() => {
      expect(screen.getByText('feedback.whatWasNotGood')).toBeDefined();
    });
  });

  it('still proceeds to rating step even when the API fetch fails (Yes path)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network error')));
    render(<FeedbackPopup {...defaultProps} />);
    await act(async () => {
      fireEvent.click(screen.getByLabelText('feedback.yes'));
    });
    await waitFor(() => {
      expect(screen.getByTestId('rating-mock')).toBeDefined();
    });
  });

  it('tracks report_submitted and moves to thank-you after submitting a report', async () => {
    // Navigate to negative-feedback step first
    render(<FeedbackPopup {...defaultProps} />);
    await act(async () => {
      fireEvent.click(screen.getByLabelText('feedback.no'));
    });
    await waitFor(() => screen.getByText('feedback.whatWasNotGood'));

    // Type a report and submit
    const textarea = screen.getByRole('textbox');
    fireEvent.change(textarea, { target: { value: 'The slides were not good' } });
    const submitBtn = screen.getByLabelText('feedback.submit');
    await act(async () => {
      fireEvent.click(submitBtn);
    });

    expect(trackEvent).toHaveBeenCalledWith('report_submitted');
    await waitFor(() => {
      expect(screen.getByText('feedback.thankYou')).toBeDefined();
    });
  });

  it('closes when Escape key is pressed', () => {
    render(<FeedbackPopup {...defaultProps} />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(defaultProps.onClose).toHaveBeenCalled();
  });
});
