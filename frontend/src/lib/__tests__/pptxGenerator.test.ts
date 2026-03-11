import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import type { LayoutDefinition } from '../../themes/types';

// ------------------------------------------------------------------
// Minimal layout fixture — shared across all 10 layout types
// ------------------------------------------------------------------
const mockLayout: LayoutDefinition = {
  titleX: 0.5, titleY: 1, titleW: 9, titleH: 1.5,
  titleSize: 36, titleColor: 'FFFFFF', titleBold: true, titleAlign: 'center',
  contentX: 0.5, contentY: 3, contentW: 9, contentH: 3,
  contentSize: 20, contentColor: 'FFFFFF', contentAlign: 'left',
  background: 'FFFFFF',
};

const allLayouts = {
  title_slide: mockLayout,
  bullet_points: mockLayout,
  bullet_points_half: mockLayout,
  two_column: { ...mockLayout, leftColumnX: 0.5, leftColumnY: 3, leftColumnW: 4, leftColumnH: 2.5, rightColumnX: 5, rightColumnW: 4 },
  quote: mockLayout,
  big_number: { ...mockLayout, bignumberColor: 'FFFFFF', bignumberSize: 80 },
  conclusion: mockLayout,
  image_text: { ...mockLayout, imageX: 5, imageY: 1, imageW: 4, imageH: 4 },
  image_full: { ...mockLayout, imageX: 0, imageY: 0, imageW: 10, imageH: 5.6 },
  questions: mockLayout,
};

// ------------------------------------------------------------------
// Module mocks
// ------------------------------------------------------------------
vi.mock('pptxgenjs', () => {
  // A chainable proxy that silently accepts any property access or call
  const makeSilent = (): any =>
    new Proxy({}, { get: (_t, _p) => () => makeSilent() });

  return {
    default: vi.fn().mockImplementation(() => ({
      author: '', company: '', revision: '1', subject: '', layout: '', title: '', theme: {},
      addSlide: vi.fn().mockImplementation(() => makeSilent()),
      write: vi.fn().mockResolvedValue(
        new Blob(['mock pptx bytes'], {
          type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        })
      ),
    })),
  };
});

vi.mock('../../themes', () => ({
  getTheme: vi.fn().mockImplementation((id: string) => ({
    id,
    colors: {
      primary: 'FFFFFF', secondary: 'CCCCCC', accent: '0000FF',
      text: '000000', background: 'FFFFFF', highlight: 'FFFF00',
    },
    fonts: { head: 'Arial', body: 'Arial' },
    masters: {
      title:   vi.fn().mockReturnValue({ title: 'MASTER', background: { color: 'FFFFFF' }, objects: [] }),
      content: vi.fn().mockReturnValue({ title: 'MASTER', objects: [], slideNumber: {} }),
      dark:    vi.fn().mockReturnValue({ background: { color: '000000' }, objects: [] }),
    },
    layouts: allLayouts,
  })),
}));

vi.mock('../backgrounds/BotanicalBackgroundManager',   () => ({ BotanicalBackgroundManager:   vi.fn().mockImplementation(() => ({ reset: vi.fn() })) }));
vi.mock('../backgrounds/CorporateBackgroundManager',   () => ({ CorporateBackgroundManager:   vi.fn().mockImplementation(() => ({ reset: vi.fn() })) }));
vi.mock('../backgrounds/NotesBackgroundManager',       () => ({ NotesBackgroundManager:       vi.fn().mockImplementation(() => ({ reset: vi.fn() })) }));
vi.mock('../backgrounds/CoffeeBreakBackgroundManager', () => ({ CoffeeBreakBackgroundManager: vi.fn().mockImplementation(() => ({ reset: vi.fn() })) }));
vi.mock('../backgrounds/EvergreenBackgroundManager',   () => ({ EvergreenBackgroundManager:   vi.fn().mockImplementation(() => ({ reset: vi.fn() })) }));

vi.mock('../backgrounds/ThemeBackgroundRouter', () => ({
  getRotatedBackground: vi.fn().mockReturnValue(null),
}));

vi.mock('../themes/NotesThemeHelper', () => ({
  NotesThemeHelper: {
    getTitleColor:   vi.fn().mockReturnValue('FFFFFF'),
    getContentColor: vi.fn().mockReturnValue('FFFFFF'),
    getAccentColor:  vi.fn().mockReturnValue('0000FF'),
  },
}));

vi.mock('../../i18n/config', () => ({
  default: { t: (key: string) => key },
}));

// ------------------------------------------------------------------
// Import after mocks are hoisted
// ------------------------------------------------------------------
const { PowerPointGenerator } = await import('../pptxGenerator');

// jsdom doesn't implement URL.createObjectURL — stub it so the download
// section of generatePresentation doesn't throw
beforeAll(() => {
  global.URL.createObjectURL = vi.fn().mockReturnValue('blob:mock-url');
  global.URL.revokeObjectURL = vi.fn();
});

// ------------------------------------------------------------------
// Helpers
// ------------------------------------------------------------------
function makePresentation(title = 'Test Presentation', layout: any = 'title_slide') {
  return {
    title,
    slides: [
      { title: 'Opening', layout, content: ['Welcome to the presentation'] },
    ],
  };
}

// ------------------------------------------------------------------
// Tests
// ------------------------------------------------------------------
describe('PowerPointGenerator', () => {
  let generator: InstanceType<typeof PowerPointGenerator>;

  beforeEach(() => {
    generator = new PowerPointGenerator();
    vi.clearAllMocks();
  });

  it('instantiates without throwing', () => {
    expect(generator).toBeInstanceOf(PowerPointGenerator);
  });

  it('returns an object with fileName and blob for a minimal presentation', async () => {
    const result = await generator.generatePresentation(makePresentation(), 'botanical');

    expect(result).toHaveProperty('fileName');
    expect(result).toHaveProperty('blob');
    expect(result.blob).toBeInstanceOf(Blob);
    expect(result.blob.size).toBeGreaterThan(0);
  });

  it('uses the presentation title as the filename base', async () => {
    const result = await generator.generatePresentation(makePresentation('My Talk'), 'botanical');

    expect(result.fileName).toBe('My Talk.pptx');
  });

  it('replaces filesystem-unsafe characters in filename', async () => {
    const result = await generator.generatePresentation(
      makePresentation('Report: Q1/Q2 "Results"'),
      'botanical'
    );

    expect(result.fileName).not.toMatch(/[<>:"/\\|?*]/);
    expect(result.fileName).toContain('.pptx');
  });

  it('falls back to "Presentation" when title is empty', async () => {
    const data = { title: '', slides: [{ title: '', layout: 'title_slide' as const, content: [] }] };
    const result = await generator.generatePresentation(data, 'botanical');

    expect(result.fileName).toBe('Presentation.pptx');
  });

  it('truncates filenames to 100 characters plus extension', async () => {
    const longTitle = 'A'.repeat(150);
    const result = await generator.generatePresentation(makePresentation(longTitle), 'botanical');

    const nameWithoutExt = result.fileName.replace('.pptx', '');
    expect(nameWithoutExt.length).toBeLessThanOrEqual(100);
  });

  it('generates a presentation with multiple slide layouts without throwing', async () => {
    const data = {
      title: 'Multi-layout deck',
      slides: [
        { title: 'Title', layout: 'title_slide' as const, content: [] },
        { title: 'Points', layout: 'bullet_points' as const, content: ['Point A', 'Point B'] },
        { title: 'Quote', layout: 'quote' as const, content: ['"Great quote"', 'Source'] },
        { title: 'Conclusion', layout: 'conclusion' as const, content: ['That is all'] },
      ],
    };

    await expect(generator.generatePresentation(data, 'corporate')).resolves.toHaveProperty('blob');
  });
});
