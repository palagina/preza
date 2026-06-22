import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import ProcessingStatus from '../ProcessingStatus';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const idle = { stage: 'idle' as const, statusKey: 'idle' };
const idleError = { stage: 'idle' as const, statusKey: 'error', errorMessage: 'Something failed' };
const parsing = { stage: 'parsing' as const, statusKey: 'extractingText' };
const analyzing = { stage: 'analyzing' as const, statusKey: 'analyzing' };
const generating = { stage: 'generating' as const, statusKey: 'generating' };
const complete = { stage: 'complete' as const, statusKey: 'complete' };
const downloaded = { stage: 'downloaded' as const, statusKey: 'downloaded' };
const error = { stage: 'error' as const, statusKey: 'error', errorMessage: 'Failed!' };

describe('ProcessingStatus', () => {
  it('renders nothing for a clean idle state', () => {
    const { container } = render(<ProcessingStatus status={idle} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders when stage is idle but statusKey is "error"', () => {
    render(<ProcessingStatus status={idleError} />);
    expect(screen.getByText('Something failed')).toBeDefined();
  });

  it('renders the status text for "parsing" stage', () => {
    render(<ProcessingStatus status={parsing} />);
    expect(screen.getByText('status.extractingText')).toBeDefined();
  });

  it('renders the status text for "analyzing" stage', () => {
    render(<ProcessingStatus status={analyzing} />);
    expect(screen.getByText('status.analyzing')).toBeDefined();
  });

  it('renders the status text for "generating" stage', () => {
    render(<ProcessingStatus status={generating} />);
    expect(screen.getByText('status.generating')).toBeDefined();
  });

  it('renders for "complete" stage without spinner', () => {
    render(<ProcessingStatus status={complete} />);
    expect(screen.getByText('status.complete')).toBeDefined();
    // No "please wait" spinner paragraph for complete
    expect(screen.queryByText('pleaseWait')).toBeNull();
  });

  it('renders for "downloaded" stage and shows the downloads button', () => {
    render(<ProcessingStatus status={downloaded} />);
    expect(screen.getByText('showInDownloads')).toBeDefined();
  });

  it('renders the error message for "error" stage', () => {
    render(<ProcessingStatus status={error} />);
    expect(screen.getByText('Failed!')).toBeDefined();
  });

  it('shows dismiss button for "error" stage when onDismiss is provided', () => {
    const dismiss = vi.fn();
    render(<ProcessingStatus status={error} onDismiss={dismiss} />);
    const btn = screen.getByLabelText('status.dismiss');
    fireEvent.click(btn);
    expect(dismiss).toHaveBeenCalledOnce();
  });

  it('shows dismiss button for "downloaded" stage when onDismiss is provided', () => {
    const dismiss = vi.fn();
    render(<ProcessingStatus status={downloaded} onDismiss={dismiss} />);
    const btn = screen.getByLabelText('status.dismiss');
    fireEvent.click(btn);
    expect(dismiss).toHaveBeenCalledOnce();
  });

  it('does not show dismiss button for "parsing" stage', () => {
    render(<ProcessingStatus status={parsing} onDismiss={vi.fn()} />);
    expect(screen.queryByLabelText('status.dismiss')).toBeNull();
  });

  it('renders a progress bar when progress > 0', () => {
    render(<ProcessingStatus status={{ ...generating, progress: 40 }} />);
    const bar = document.querySelector('[style*="width: 40%"]');
    expect(bar).not.toBeNull();
  });

  it('does not render a progress bar when progress is 0', () => {
    render(<ProcessingStatus status={{ ...generating, progress: 0 }} />);
    const bar = document.querySelector('[style*="width: 0%"]');
    expect(bar).toBeNull();
  });

  it('renders extractingContent status with filename and counts', () => {
    const status = {
      stage: 'parsing' as const,
      statusKey: 'extractingContent',
      fileName: 'report.pdf',
      fileIndex: 2,
      fileCount: 5,
    };
    render(<ProcessingStatus status={status} />);
    expect(screen.getByText(/report\.pdf.*2\/5/)).toBeDefined();
  });
});
