import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: string) => fallback ?? key,
    i18n: { language: 'en' },
  }),
}));

vi.mock('../../../lib/analytics', () => ({
  trackEvent: vi.fn(),
}));

// Mock all theme thumbnail images
vi.mock('../../../../assets/theme-thumbnails/navy/1.png', () => ({ default: 'navy1.png' }));
vi.mock('../../../../assets/theme-thumbnails/navy/2.png', () => ({ default: 'navy2.png' }));
vi.mock('../../../../assets/theme-thumbnails/navy/3.png', () => ({ default: 'navy3.png' }));
vi.mock('../../../../assets/theme-thumbnails/emerald/1.png', () => ({ default: 'emerald1.png' }));
vi.mock('../../../../assets/theme-thumbnails/emerald/2.png', () => ({ default: 'emerald2.png' }));
vi.mock('../../../../assets/theme-thumbnails/emerald/3.png', () => ({ default: 'emerald3.png' }));
vi.mock('../../../../assets/theme-thumbnails/executive_gold/1.png', () => ({ default: 'gold1.png' }));
vi.mock('../../../../assets/theme-thumbnails/executive_gold/2.png', () => ({ default: 'gold2.png' }));
vi.mock('../../../../assets/theme-thumbnails/executive_gold/3.png', () => ({ default: 'gold3.png' }));
vi.mock('../../../../assets/theme-thumbnails/executive_green/1.png', () => ({ default: 'exegreen1.png' }));
vi.mock('../../../../assets/theme-thumbnails/executive_green/2.png', () => ({ default: 'exegreen2.png' }));
vi.mock('../../../../assets/theme-thumbnails/executive_green/3.png', () => ({ default: 'exegreen3.png' }));
vi.mock('../../../../assets/theme-thumbnails/purple/1.png', () => ({ default: 'purple1.png' }));
vi.mock('../../../../assets/theme-thumbnails/purple/2.png', () => ({ default: 'purple2.png' }));
vi.mock('../../../../assets/theme-thumbnails/purple/3.png', () => ({ default: 'purple3.png' }));
vi.mock('../../../../assets/theme-thumbnails/red/1.png', () => ({ default: 'red1.png' }));
vi.mock('../../../../assets/theme-thumbnails/red/2.png', () => ({ default: 'red2.png' }));
vi.mock('../../../../assets/theme-thumbnails/red/3.png', () => ({ default: 'red3.png' }));

import { TemplateSelector } from '../TemplateSelector';
import { trackEvent } from '../../../lib/analytics';

describe('TemplateSelector', () => {
  const onTemplateChange = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the trigger button', () => {
    render(
      <TemplateSelector selectedTemplateId="navy" onTemplateChange={onTemplateChange} />
    );
    expect(screen.getByRole('button')).toBeDefined();
  });

  it('shows the currently selected template name', () => {
    render(
      <TemplateSelector selectedTemplateId="navy" onTemplateChange={onTemplateChange} />
    );
    // The t() mock returns the fallback — component uses t(nameKey, 'Navy Professional')
    expect(screen.getByText('Navy Professional')).toBeDefined();
  });

  it('dropdown is closed by default', () => {
    render(
      <TemplateSelector selectedTemplateId="navy" onTemplateChange={onTemplateChange} />
    );
    expect(screen.getByRole('button').getAttribute('aria-expanded')).toBe('false');
  });

  it('opens the dropdown when the trigger button is clicked', () => {
    render(
      <TemplateSelector selectedTemplateId="navy" onTemplateChange={onTemplateChange} />
    );
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button').getAttribute('aria-expanded')).toBe('true');
  });

  it('shows all 6 template options when open', () => {
    render(
      <TemplateSelector selectedTemplateId="navy" onTemplateChange={onTemplateChange} />
    );
    fireEvent.click(screen.getByRole('button'));
    const listbox = screen.getByRole('listbox');
    expect(listbox).toBeDefined();
    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(6);
  });

  it('calls onTemplateChange with the selected template id', () => {
    render(
      <TemplateSelector selectedTemplateId="navy" onTemplateChange={onTemplateChange} />
    );
    fireEvent.click(screen.getByRole('button'));
    const options = screen.getAllByRole('option');
    fireEvent.click(options[1]); // second template (emerald)
    expect(onTemplateChange).toHaveBeenCalledWith('emerald');
  });

  it('closes the dropdown after selecting a template', () => {
    render(
      <TemplateSelector selectedTemplateId="navy" onTemplateChange={onTemplateChange} />
    );
    fireEvent.click(screen.getByRole('button'));
    const options = screen.getAllByRole('option');
    fireEvent.click(options[0]);
    expect(screen.getByRole('button').getAttribute('aria-expanded')).toBe('false');
  });

  it('tracks template_dropdown_opened only when opening the dropdown', () => {
    render(
      <TemplateSelector selectedTemplateId="navy" onTemplateChange={onTemplateChange} />
    );
    const trigger = screen.getByRole('button');
    fireEvent.click(trigger); // open
    expect(trackEvent).toHaveBeenCalledWith('template_dropdown_opened');
    (trackEvent as ReturnType<typeof vi.fn>).mockClear();
    fireEvent.click(trigger); // close — should NOT track
    expect(trackEvent).not.toHaveBeenCalledWith('template_dropdown_opened');
  });

  it('tracks template_selected with the chosen template id', () => {
    render(
      <TemplateSelector selectedTemplateId="navy" onTemplateChange={onTemplateChange} />
    );
    fireEvent.click(screen.getByRole('button'));
    const options = screen.getAllByRole('option');
    fireEvent.click(options[1]); // emerald
    expect(trackEvent).toHaveBeenCalledWith('template_selected', { template: 'emerald' });
  });
});
