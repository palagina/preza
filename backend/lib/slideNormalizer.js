import { BIG_NUMBER_AUTOFIX_RE } from '../constants.js';

const LAYOUT_ALIASES = {
  picture: 'picture_with_caption',
  '1_picture': '1_picture_with_caption',
  picture_reverse: 'picture_with_caption_reverse',
  '1_picture_reverse': '1_picture_with_caption_reverse',
  reverse_picture_with_caption: 'picture_with_caption_reverse',
  '1_reverse_picture_with_caption': '1_picture_with_caption_reverse',
  image_reverse: 'picture_with_caption_reverse',
  '1_image_reverse': '1_picture_with_caption_reverse',
};

const BACKGROUND_IMAGE_LAYOUTS = new Set(['section_header']);
const IMAGE_LAYOUTS = new Set(['picture_with_caption', '1_picture_with_caption', 'picture_with_caption_reverse', '1_picture_with_caption_reverse', 'blank']);
const CAPTION_BODY_IMAGE_LAYOUTS = new Set(['content_with_caption', '1_content_with_caption']);

const IMAGE_TEXT_LAYOUTS = new Set(['picture_with_caption', '1_picture_with_caption', 'picture_with_caption_reverse', '1_picture_with_caption_reverse']);
const IMAGE_TEXT_LAYOUTS_FOR_BIG_NUMBER_FIX = new Set(['picture_with_caption', '1_picture_with_caption', 'picture_with_caption_reverse', '1_picture_with_caption_reverse']);

const MAX_IMAGE_BULLETS = 4;
const MAX_BULLET_CHARS = 140;

// ── Private helpers ───────────────────────────────────────────────────────────

function stripImageFields(s) {
  const slide = { ...s };
  if (slide.useImage) slide.useImage = false;
  delete slide.imageIndex;
  delete slide.imageData;
  delete slide.imageCredit;
  delete slide.imageCreditUrl;
  delete slide.imageSearch;
  delete slide.imageSearchUsed;
  delete slide.bodyUseImage;
  return slide;
}

function stripImageFieldsInPlace(slide) {
  if (!slide || typeof slide !== 'object') return;
  if (slide.useImage) slide.useImage = false;
  delete slide.imageIndex;
  delete slide.imageData;
  delete slide.imageCredit;
  delete slide.imageCreditUrl;
  delete slide.imageSearch;
  delete slide.imageSearchUsed;
  delete slide.bodyUseImage;
  if (slide.backgroundImage) slide.backgroundImage = false;
}

function normalizeCaptionedContent(slide) {
  const content = Array.isArray(slide.content)
    ? slide.content.filter(item => item !== undefined && item !== null)
    : [];

  const NBSP = '\u00A0';
  delete slide.bodyUseImage;

  if (content.length === 0) {
    slide.content = [NBSP, NBSP];
    return;
  }

  if (content.length === 1) {
    const singleText = String(content[0]).trim();

    if (singleText.length > 300) {
      const splitByBlankLines = (text) =>
        text
          .split(/\n\s*\n+/)
          .map(p => p.replace(/\s+/g, ' ').trim())
          .filter(Boolean);

      let paragraphs = splitByBlankLines(singleText);

      if (paragraphs.length <= 1) {
        const normalized = singleText.replace(/\s+/g, ' ').trim();
        const minCut = Math.min(200, Math.floor(normalized.length / 2));
        let cut = normalized.indexOf('. ', 120);
        if (cut === -1 || cut > normalized.length - 50) {
          cut = minCut;
        } else {
          cut = cut + 1;
        }
        const first = normalized.slice(0, cut).trim();
        const rest = normalized.slice(cut).trim();
        paragraphs = [first, ...(rest ? [rest] : [])];
      }

      const captionText = paragraphs[0] || NBSP;
      const bodyParagraphs = paragraphs.slice(1);
      const bodyBullets = bodyParagraphs
        .map(p => p.trim())
        .filter(Boolean)
        .map(p => `• ${p}`)
        .join('\n');

      slide.content = [captionText, bodyBullets || NBSP];
      return;
    }

    slide.content = [singleText || NBSP, NBSP];
    slide.bodyUseImage = true;
    return;
  }

  const caption = String(content[0]).trim();
  const body = content.slice(1).map(item => String(item).trim()).filter(Boolean).join(' ');
  slide.content = [caption || NBSP, body || caption || NBSP];
}

function splitOverflowBullets(slides) {
  const result = [];
  slides.forEach((slide) => {
    if (!slide || typeof slide !== 'object') {
      result.push(slide);
      return;
    }

    if (!IMAGE_TEXT_LAYOUTS.has(slide.layout) || !Array.isArray(slide.content)) {
      result.push(slide);
      return;
    }

    const bullets = slide.content.map(v => (typeof v === 'string' ? v.trim() : String(v).trim())).filter(Boolean);
    if (bullets.length === 0) {
      result.push(slide);
      return;
    }

    const kept = [];
    const overflow = [];
    bullets.forEach((b) => {
      if (kept.length < MAX_IMAGE_BULLETS && b.length <= MAX_BULLET_CHARS) {
        kept.push(b);
      } else {
        overflow.push(b);
      }
    });

    if (overflow.length === 0 && kept.length === bullets.length && bullets.length <= MAX_IMAGE_BULLETS) {
      result.push(slide);
      return;
    }

    const updated = { ...slide, content: kept.length > 0 ? kept : bullets.slice(0, MAX_IMAGE_BULLETS) };
    result.push(updated);

    if (overflow.length === 0) return;

    const makeContinuationTitle = (title) => {
      const base = typeof title === 'string' ? title.trim() : '';
      if (!base) return 'Details';
      const suffix = ' (cont.)';
      if (base.length + suffix.length <= 45) return base + suffix;
      return base;
    };

    const chunkSize = 6;
    for (let i = 0; i < overflow.length; i += chunkSize) {
      const chunk = overflow.slice(i, i + chunkSize);
      const followUp = stripImageFields(updated);
      followUp.layout = 'title_and_content';
      followUp.title = makeContinuationTitle(updated.title);
      followUp.content = chunk;
      result.push(followUp);
    }
  });
  return result;
}

function isBigNumberTriplet(content) {
  if (!Array.isArray(content) || content.length !== 3) return false;
  const label = typeof content[0] === 'string' ? content[0].trim() : String(content[0] ?? '').trim();
  const numberText = typeof content[1] === 'string' ? content[1].trim() : String(content[1] ?? '').trim();
  const context = typeof content[2] === 'string' ? content[2].trim() : String(content[2] ?? '').trim();

  if (!label || !numberText || !context) return false;
  if (numberText.length > 8) return false;
  if (!BIG_NUMBER_AUTOFIX_RE.test(numberText)) return false;
  const firstToken = numberText.match(/^\$?[\d.,]+/);
  if (!firstToken) return false;

  const labelWords = label.split(/\s+/).filter(Boolean).length;
  const contextWords = context.split(/\s+/).filter(Boolean).length;
  if (labelWords > 10) return false;
  if (contextWords > 16) return false;
  return true;
}

function getSlideFingerprint(slide) {
  const title = typeof slide.title === 'string' ? slide.title : '';
  const content = Array.isArray(slide.content) ? slide.content : [];
  const allText = [title, ...content].map(t => (typeof t === 'string' ? t : String(t))).join(' ');
  const cleaned = allText.replace(/[\u2022•\-–—]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const sentenceLike = cleaned
    .replace(/\n/g, ' ')
    .split(/[.!?]+/)
    .map(s => s.replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim())
    .filter(s => s.length >= 8);
  const uniqueSentences = Array.from(new Set(sentenceLike)).sort();
  const titleKey = title.toLowerCase().replace(/\s+/g, ' ').trim();
  return `${titleKey}|${uniqueSentences.join('|')}`;
}

function preferLightDeduplicateSlides(slides) {
  const keepByFingerprint = new Map();
  const removedIndices = new Set();

  slides.forEach((slide, idx) => {
    if (!slide || typeof slide !== 'object') return;
    const fingerprint = getSlideFingerprint(slide);
    if (!fingerprint || fingerprint.endsWith('|')) return;

    const prevIdx = keepByFingerprint.get(fingerprint);
    if (prevIdx === undefined) {
      keepByFingerprint.set(fingerprint, idx);
      return;
    }

    const prev = slides[prevIdx];
    const prevIsLight = typeof prev?.layout === 'string' && prev.layout.startsWith('1_');
    const currIsLight = typeof slide.layout === 'string' && slide.layout.startsWith('1_');

    if (currIsLight && !prevIsLight) {
      removedIndices.add(prevIdx);
      keepByFingerprint.set(fingerprint, idx);
    } else {
      removedIndices.add(idx);
    }
  });

  if (removedIndices.size === 0) return slides;
  console.log(`[AI] 🧹 Removed ${removedIndices.size} duplicate slide${removedIndices.size > 1 ? 's' : ''} (kept light variants when available)`);
  return slides.filter((_, idx) => !removedIndices.has(idx));
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Normalise raw AI slide output before slide-mix enforcement.
 * Mutates slides in place and may insert continuation slides.
 * @param {Array} slides - Raw slides array from AI
 * @returns {Array} Normalised slides array
 */
export function normalizeAIResponse(slides) {
  // 1. Layout alias normalisation + background image restriction
  slides.forEach((slide, idx) => {
    if (slide && typeof slide === 'object' && typeof slide.layout === 'string') {
      const normalized = LAYOUT_ALIASES[slide.layout];
      if (normalized) {
        console.log(`[AI] 🔄 Normalizing layout alias on slide ${idx + 1} ("${slide.title || 'untitled'}"): ${slide.layout} → ${normalized}`);
        slide.layout = normalized;
      }
      if (slide.backgroundImage === true && !BACKGROUND_IMAGE_LAYOUTS.has(slide.layout)) {
        delete slide.backgroundImage;
      }
    }

    // 2. Content array item sanitisation (objects → strings)
    if (slide.content && Array.isArray(slide.content)) {
      slide.content = slide.content.map((item, itemIdx) => {
        if (typeof item === 'string') return item;
        if (typeof item === 'object' && item !== null) {
          console.warn(`[AI] ⚠️  Slide ${idx + 1} ("${slide.title || 'untitled'}"): content[${itemIdx}] is an object, converting to string`);
          if (item.text) return item.text;
          if (item.content) return item.content;
          if (item.value) return item.value;
          return JSON.stringify(item);
        }
        return String(item);
      });
    }
  });

  // 3. normalizeCaptionedContent for caption slides
  slides.forEach((slide) => {
    if (slide.layout === 'content_with_caption' || slide.layout === '1_content_with_caption') {
      normalizeCaptionedContent(slide);
    }
  });

  // 4. Strip image fields from non-image layouts
  slides.forEach((slide) => {
    if (!slide || typeof slide !== 'object') return;
    const isImageLayout = IMAGE_LAYOUTS.has(slide.layout);
    const isCaptionBodyImage = CAPTION_BODY_IMAGE_LAYOUTS.has(slide.layout) && slide.bodyUseImage === true;
    const isBackgroundImage = slide.backgroundImage === true && BACKGROUND_IMAGE_LAYOUTS.has(slide.layout);

    if (!isImageLayout && !isCaptionBodyImage && !isBackgroundImage) {
      delete slide.imageSearch;
      delete slide.imageSearchUsed;
      delete slide.imageData;
      delete slide.imageCredit;
      delete slide.imageCreditUrl;
      if (slide.useImage) slide.useImage = false;
      delete slide.imageIndex;
      delete slide.bodyUseImage;
      delete slide.backgroundImage;
      return;
    }
    if (isCaptionBodyImage) {
      if (slide.useImage) slide.useImage = false;
      delete slide.imageIndex;
    }
    if (isBackgroundImage) {
      if (slide.useImage) slide.useImage = false;
      delete slide.imageIndex;
    }
    if (slide.useImage && slide.imageIndex !== undefined) {
      delete slide.imageSearch;
    }
  });

  // 5. Split overflow bullets on image-text slides
  slides = splitOverflowBullets(slides);

  // 6. Big-number triplet auto-normalisation
  slides.forEach((slide, idx) => {
    if (!slide || typeof slide !== 'object') return;
    const title = typeof slide.title === 'string' ? slide.title.toLowerCase() : '';
    if (title.includes('sources') || title.includes('question')) return;
    if (slide.layout === 'title_slide' || slide.layout === 'title_only') return;
    if (slide.layout === 'big_number') return;
    if (!isBigNumberTriplet(slide.content)) return;

    const wasImageText = IMAGE_TEXT_LAYOUTS_FOR_BIG_NUMBER_FIX.has(slide.layout);
    slide.layout = 'big_number';
    stripImageFieldsInPlace(slide);
    console.log(`[AI] 🔁 Normalized slide ${idx + 1} ("${slide.title}")${wasImageText ? ' (image-text)' : ''} to big_number: ${JSON.stringify(slide.content)}`);
  });

  // 7. Per-slide corrections (title_and_content, big_number, two_content)
  slides.forEach((slide, idx) => {
    if (slide.layout === 'title_and_content' && slide.content && Array.isArray(slide.content)) {
      const totalWords = slide.content.reduce((sum, text) => sum + (typeof text === 'string' ? text.split(/\s+/).length : 0), 0);
      const totalChars = slide.content.reduce((sum, text) => sum + (typeof text === 'string' ? text.length : 0), 0);

      if (totalChars > 700) {
        console.warn(`[AI] ⚠️  Slide ${idx + 1} ("${slide.title}"): title_and_content has ${totalChars} characters (exceeds 700 limit). Truncating content.`);
        let charCount = 0;
        const truncatedContent = [];
        for (const text of slide.content) {
          const textStr = typeof text === 'string' ? text : '';
          if (charCount + textStr.length <= 700) {
            truncatedContent.push(textStr);
            charCount += textStr.length;
          } else {
            break;
          }
        }
        slide.content = truncatedContent;
      }

      if (totalWords < 40) {
        const prevSlide = idx > 0 ? slides[idx - 1] : null;
        const nextSlide = idx < slides.length - 1 ? slides[idx + 1] : null;
        const hasLightBefore = prevSlide && prevSlide.layout === '1_title_and_content';
        const hasLightAfter  = nextSlide && nextSlide.layout === '1_title_and_content';
        if (!hasLightBefore && !hasLightAfter) {
          console.log(`[AI] 🔄 Converting slide ${idx + 1} ("${slide.title}") from title_and_content to 1_title_and_content (${totalWords} words)`);
          slide.layout = '1_title_and_content';
        }
      }
    }

    // Validate and auto-correct big_number slides
    if (slide.layout === 'big_number' && slide.content && Array.isArray(slide.content)) {
      const isValid = slide.content.length === 3 &&
                      slide.content[1] &&
                      String(slide.content[1]).length <= 5 &&
                      BIG_NUMBER_AUTOFIX_RE.test(String(slide.content[1]));

      if (!isValid) {
        let fixedContent = null;

        if (slide.content.length === 1) {
          const text = String(slide.content[0]);
          const match = text.match(BIG_NUMBER_AUTOFIX_RE);
          if (match) {
            const number = match[0];
            const remaining = text.replace(match[0], '').trim();
            fixedContent = [slide.title || 'Metric', number, remaining || 'Data point'];
          }
        } else if (slide.content.length === 2) {
          const item0 = String(slide.content[0]);
          const item1 = String(slide.content[1]);
          const match0 = item0.match(BIG_NUMBER_AUTOFIX_RE);
          const match1 = item1.match(BIG_NUMBER_AUTOFIX_RE);
          if (match0 && !match1) {
            fixedContent = [item1, match0[0], ''];
          } else if (match1 && !match0) {
            fixedContent = [item0, match1[0], ''];
          } else if (match0 && match1) {
            const num0 = match0[0];
            const num1 = match1[0];
            if (num0.length <= num1.length && num0.length <= 5) {
              fixedContent = [item1, num0, ''];
            } else if (num1.length <= 5) {
              fixedContent = [item0, num1, ''];
            }
          }
        } else if (slide.content.length > 3) {
          for (let i = 0; i < slide.content.length; i++) {
            const item = String(slide.content[i]);
            const match = item.match(BIG_NUMBER_AUTOFIX_RE);
            if (match && match[0].length <= 5) {
              const title = slide.content[i - 1] ? String(slide.content[i - 1]) : slide.title;
              const description = slide.content[i + 1] ? String(slide.content[i + 1]) : '';
              fixedContent = [title, match[0], description];
              break;
            }
          }
        }

        if (fixedContent && fixedContent[1] && String(fixedContent[1]).length <= 5) {
          console.log(`[AI] 🔧 Auto-corrected big_number slide ${idx + 1} ("${slide.title}"): ${JSON.stringify(slide.content)} → ${JSON.stringify(fixedContent)}`);
          slide.content = fixedContent;
        } else {
          console.warn(`[AI] ⚠️  Slide ${idx + 1} ("${slide.title}"): big_number has invalid content. Converting to title_and_content.`);
          slide.layout = 'title_and_content';
        }
      }
    }

    // Flatten two_content column1/column2 objects
    if (slide.layout === 'two_content' && slide.content && Array.isArray(slide.content)) {
      let needsFixing = false;
      const flattenedContent = [];
      slide.content.forEach(item => {
        if (typeof item === 'object' && item !== null && ('column1' in item || 'column2' in item)) {
          needsFixing = true;
          if ('column1' in item && Array.isArray(item.column1)) {
            flattenedContent.push(...item.column1);
          } else if ('column1' in item) {
            flattenedContent.push(String(item.column1));
          }
          if ('column2' in item && Array.isArray(item.column2)) {
            flattenedContent.push(...item.column2);
          } else if ('column2' in item) {
            flattenedContent.push(String(item.column2));
          }
        }
      });
      if (needsFixing && flattenedContent.length > 0) {
        console.log(`[AI] 🔄 Fixing two_content slide ${idx + 1} ("${slide.title}"): flattening column structure`);
        slide.content = flattenedContent;
      }
    }
  });

  // 8. Deduplication (prefer light variants)
  slides = preferLightDeduplicateSlides(slides);

  // 9. Reorder Questions/Sources to end
  const isQuestionsSlide = (s) => typeof s.title === 'string' && /question/i.test(s.title);
  const isSourcesSlide   = (s) => typeof s.title === 'string' && /source/i.test(s.title);
  const questionsSlides = slides.filter(isQuestionsSlide);
  const sourcesSlides   = slides.filter(isSourcesSlide);
  const otherSlides     = slides.filter(s => !isQuestionsSlide(s) && !isSourcesSlide(s));
  if (questionsSlides.length || sourcesSlides.length) {
    slides = [...otherSlides, ...questionsSlides, ...sourcesSlides];
    console.log('[AI] 📌 Reordered: Questions/Sources moved to last positions');
  }

  return slides;
}
