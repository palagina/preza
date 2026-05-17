import { BIG_NUMBER_AUTOFIX_RE, DIVERSITY_NUMBER_RE, DIVERSITY_EXTRACT_NUMBER_RE } from '../constants.js';

const IMAGE_LAYOUTS = new Set([
  'picture_with_caption', '1_picture_with_caption',
  'picture_with_caption_reverse', '1_picture_with_caption_reverse',
  'blank',
]);
const CAPTION_BODY_IMAGE_LAYOUTS = new Set(['content_with_caption', '1_content_with_caption']);
const BACKGROUND_IMAGE_LAYOUTS  = new Set(['section_header']);

// ── Helpers ───────────────────────────────────────────────────────────────────

export function layoutFamily(layout) {
  if (typeof layout !== 'string') return '';
  return layout.startsWith('1_') ? layout.slice(2) : layout;
}

function stripAllImageFields(slide) {
  const s = { ...slide };
  s.useImage = false;
  delete s.imageIndex;
  delete s.imageData;
  delete s.imageCredit;
  delete s.imageCreditUrl;
  delete s.imageSearch;
  delete s.imageSearchUsed;
  delete s.bodyUseImage;
  delete s.backgroundImage;
  return s;
}

function captionBodyToBullets(content) {
  const list = Array.isArray(content) ? content : [];
  const caption = typeof list[0] === 'string' ? list[0].trim() : '';
  const body = typeof list[1] === 'string' ? list[1] : '';
  const bodyLines = body
    .split(/\n+/)
    .map(l => l.replace(/^\s*[•\-–—]\s*/u, '').trim())
    .filter(Boolean);
  const bullets = [caption, ...bodyLines].filter(Boolean);
  return bullets.length > 0 ? bullets : [''];
}

function isTextOnlySlide(slide) {
  if (!slide || typeof slide !== 'object') return true;
  if (slide.backgroundImage === true && BACKGROUND_IMAGE_LAYOUTS.has(slide.layout) && slide.imageData) return false;
  if (CAPTION_BODY_IMAGE_LAYOUTS.has(slide.layout) && slide.bodyUseImage === true && slide.imageData) return false;
  if (IMAGE_LAYOUTS.has(slide.layout) && slide.imageData) return false;
  if (slide.imageData) return false;
  return true;
}

function convertImageSlideToText(slide) {
  const family = layoutFamily(slide.layout);
  const base = stripAllImageFields(slide);

  if (family === 'blank') {
    base.layout = 'title_only';
    base.content = [];
    return base;
  }
  if (family === 'content_with_caption') {
    base.layout = 'title_and_content';
    base.content = captionBodyToBullets(slide.content).slice(0, 6);
    return base;
  }
  base.layout = 'title_and_content';
  if (!Array.isArray(base.content)) base.content = [];
  return base;
}

// ── Enforcement functions ─────────────────────────────────────────────────────

function enforceTitleSlideSubtitle(slides) {
  if (!slides.length) return slides;
  const first = slides[0];
  if (first.layout === 'title_slide') {
    if (!Array.isArray(first.content) || !first.content[0] || String(first.content[0]).trim() === '') {
      first.content = [`A comprehensive overview of ${first.title || 'this topic'}`];
      console.log('\x1b[36m[Validation] ℹ️  Injected missing subtitle into title slide\x1b[0m');
    }
  }
  return slides;
}

function enforceQuoteSlideContent(slides) {
  let removed = 0;
  let fixed = 0;
  const result = slides.filter((slide) => {
    if (slide?.layout !== 'quote') return true;
    const content = slide.content || [];
    if (content.length < 2) { removed++; return false; }
    const quoteText = String(content[0] || '').trim();
    const author    = String(content[1] || '').trim();
    if (!quoteText || quoteText.length < 10) { removed++; return false; }
    if (!author.includes('—') && !author.includes('-') && !author.includes('–')) { removed++; return false; }
    if (content.length > 2) { slide.content = [String(content[0]), String(content[1])]; fixed++; }
    return true;
  });
  if (removed > 0) console.log(`\x1b[36m[Validation] ℹ️  Removed ${removed} malformed/fabricated quote slide(s)\x1b[0m`);
  if (fixed > 0)   console.log(`\x1b[36m[Validation] ℹ️  Trimmed ${fixed} quote slide(s) to 2 content items\x1b[0m`);
  return result;
}

function enforceOnlyOneQuestionsAndSources(slides) {
  let questionsCount = 0;
  let sourcesCount   = 0;
  let fixed          = 0;
  const slidesToRemove = new Set();

  for (let i = 0; i < slides.length; i++) {
    const title = slides[i]?.title?.toLowerCase() || '';
    const isQuestions = title.includes('question') || title === 'q&a' || title === 'qa';
    const isSources   = title.includes('source') || title.includes('reference') || title.includes('bibliograph');
    if (isQuestions) { questionsCount++; if (questionsCount > 1) { slidesToRemove.add(i); fixed++; } }
    else if (isSources) { sourcesCount++; if (sourcesCount > 1) { slidesToRemove.add(i); fixed++; } }
  }
  for (let i = slides.length - 1; i >= 0; i--) {
    if (slidesToRemove.has(i)) slides.splice(i, 1);
  }
  if (fixed > 0) console.log(`\x1b[36m[Validation] ℹ️  Removed ${fixed} duplicate Questions/Sources slide(s)\x1b[0m`);
  return slides;
}

function enforceQuestionsAndSourcesLayouts(slides) {
  let fixes = 0;
  let imagesRemoved = 0;
  const clearImages = (slide) => {
    if (slide.imageSearch || slide.useImage || slide.imageIndex !== undefined || slide.imageData) imagesRemoved++;
    slide.useImage = false;
    delete slide.imageIndex; delete slide.imageSearch; delete slide.imageSearchUsed;
    delete slide.imageData; delete slide.imageCredit; delete slide.imageCreditUrl;
    delete slide.bodyUseImage; delete slide.backgroundImage;
  };

  for (const slide of slides) {
    const title = slide?.title?.toLowerCase() || '';
    if (title.includes('question') || title === 'q&a' || title === 'qa') {
      if (slide.layout !== 'title_only') { slide.layout = 'title_only'; slide.content = []; fixes++; }
      clearImages(slide);
    } else if (title.includes('source') || title.includes('reference') || title.includes('bibliograph')) {
      if (slide.layout !== 'title_and_content') {
        slide.layout = 'title_and_content';
        if (!Array.isArray(slide.content)) slide.content = [];
        fixes++;
      }
      clearImages(slide);
    }
  }
  if (fixes > 0)        console.log(`\x1b[36m[Validation] ℹ️  Fixed ${fixes} slide layout(s) for Questions/Sources\x1b[0m`);
  if (imagesRemoved > 0) console.log(`\x1b[36m[Validation] ℹ️  Removed images from ${imagesRemoved} Questions/Sources slide(s)\x1b[0m`);
  return slides;
}

function enforceBigNumberAndQuotePresence(slides) {
  if (slides.length < 6) return slides;
  let hasBigNumber = slides.some(s => s.layout === 'big_number');
  let converted = 0;

  if (!hasBigNumber) {
    for (let i = slides.length - 2; i > 0; i--) {
      const slide = slides[i];
      if (slide.layout !== 'title_and_content' && slide.layout !== '1_title_and_content') continue;
      const titleLower = (slide.title || '').toLowerCase();
      if (['summary','conclusion','overview','introduction','agenda','takeaway','recap']
          .some(w => titleLower.includes(w))) continue;
      const content = slide.content || [];
      if (content.length === 0) continue;

      const numberIdx = content.findIndex(c => DIVERSITY_NUMBER_RE.test(String(c)));
      if (numberIdx === -1) continue;
      const numberItem  = String(content[numberIdx]);
      const numberMatch = numberItem.match(DIVERSITY_EXTRACT_NUMBER_RE);
      if (!numberMatch) continue;
      const extractedNumber = numberMatch[0];
      if (extractedNumber.length > 5) continue;

      slide.layout = 'big_number';
      if (content.length >= 3 && numberIdx === 1) {
        slide.content = content.slice(0, 3).map(String);
      } else {
        const label = content.slice(0, numberIdx).join(' ') || slide.title;
        const description = content.slice(numberIdx + 1).join(' ').slice(0, 60).trim();
        slide.content = [label, extractedNumber, description];
      }
      console.log(`[AI] 🔄 Injected big_number slide from title_and_content #${i + 1} ("${slide.title}"): [${slide.content.join(', ')}]`);
      converted++;
      break;
    }
  }
  if (converted > 0) console.log(`\x1b[36m[Mix] ℹ️  Injected ${converted} big_number slide(s) for visual diversity\x1b[0m`);
  return slides;
}

function promoteShortTextSlides(slides) {
  const MIN_CONTENT_LENGTH = 300;
  const skipLayouts = new Set(['title_slide','title_only','big_number','quote','section_header','1_section_header','blank']);
  const imageLayoutFamilies = new Set(['picture_with_caption','picture_with_caption_reverse','blank']);
  let promoted = 0;

  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    if (!slide) continue;
    if (skipLayouts.has(slide.layout)) continue;
    const family = layoutFamily(slide.layout);
    if (imageLayoutFamilies.has(family)) continue;
    if (family === 'content_with_caption') continue;
    const title = slide.title?.toLowerCase() || '';
    if (title.includes('question') || title.includes('source') || title.includes('reference')) continue;
    const contentText = Array.isArray(slide.content) ? slide.content.join(' ') : '';
    const totalLength = (slide.title || '').length + contentText.length;
    if (totalLength < MIN_CONTENT_LENGTH) {
      const isLight = slide.layout?.startsWith('1_');
      slide.layout = isLight ? '1_picture_with_caption' : 'picture_with_caption';
      if (!slide.imageSearch) {
        slide.imageSearch = (slide.title || 'business professional').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
      }
      promoted++;
      console.log(`\x1b[36m[Mix]   Promoted "${slide.title}" (${totalLength} chars) → picture_with_caption\x1b[0m`);
    }
  }
  if (promoted > 0) console.log(`\x1b[36m[Mix] ℹ️  Promoted ${promoted} short text slide(s) to image layouts (< ${MIN_CONTENT_LENGTH} chars)\x1b[0m`);
  return slides;
}

function enforceMinimumImageRatio(slides) {
  const total = slides.length;
  if (total === 0) return slides;

  const IMAGE_SLIDE_LAYOUTS = new Set([
    'picture_with_caption','1_picture_with_caption',
    'picture_with_caption_reverse','1_picture_with_caption_reverse','blank',
  ]);
  const isImageSlide = (s) => {
    if (!s) return false;
    if (IMAGE_SLIDE_LAYOUTS.has(s.layout)) return true;
    if (s.backgroundImage === true && BACKGROUND_IMAGE_LAYOUTS.has(s.layout)) return true;
    return false;
  };
  const countImages = () => slides.filter(isImageSlide).length;
  const minImages = Math.max(5, Math.ceil(total * 0.50));
  let current = countImages();
  if (current >= minImages) return slides;

  const skipLayouts = new Set(['title_slide','title_only','big_number','quote','section_header','1_section_header','two_content','1_two_content','comparison','1_comparison']);
  let converted = 0;

  for (let i = 1; i < slides.length - 2 && current < minImages; i++) {
    const slide = slides[i];
    if (!slide || isImageSlide(slide) || skipLayouts.has(slide.layout)) continue;
    const title = slide.title?.toLowerCase() || '';
    if (title.includes('question') || title.includes('source') || title.includes('reference')) continue;
    const isLight = slide.layout?.startsWith('1_');
    slide.layout = isLight ? '1_picture_with_caption' : 'picture_with_caption';
    if (!slide.imageSearch) {
      slide.imageSearch = (slide.title || 'business professional').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
    }
    converted++;
    current = countImages();
  }
  if (converted > 0) {
    console.log(`\x1b[36m[Mix] ℹ️  Converted ${converted} text slide(s) to image layouts — now ${current}/${total} image slides\x1b[0m`);
  } else if (current < minImages) {
    console.log(`\x1b[33m[Mix] ⚠️  Could not reach min image ratio — have ${current}/${total} (target: ${minImages})\x1b[0m`);
  }
  return slides;
}

function convertShortCaptionSlides(slides) {
  let conversions = 0;
  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    if (!slide) continue;
    if (slide.layout !== 'content_with_caption' && slide.layout !== '1_content_with_caption') continue;
    const content = slide.content || [];
    if (content.length !== 2) continue;
    const caption = String(content[0] || '');
    const body    = String(content[1] || '');
    if ((caption + body).length >= 300) continue;

    const isLight = slide.layout.startsWith('1_');
    let bulletPoints = [];
    if (body.includes('\n') || body.includes('•')) {
      bulletPoints = body.split(/\n+/).map(l => l.trim().replace(/^[•\-\*]\s*/, '')).filter(l => l.length > 0);
    } else {
      bulletPoints = [body];
    }
    if (caption.length > 5) bulletPoints.unshift(caption);

    const updated = { ...slide, layout: isLight ? '1_title_and_content' : 'title_and_content', content: bulletPoints };
    delete updated.bodyUseImage;
    slides[i] = updated;
    conversions++;
  }
  if (conversions > 0) console.log(`\x1b[36m[Mix] ℹ️  Converted ${conversions} short caption slide(s) to title_and_content\x1b[0m`);
  return slides;
}

function enforceMinimumTextOnlyRatio(slides, minRatio = 0.30) {
  const total = slides.length;
  if (total === 0) return slides;
  const minText = Math.ceil(total * minRatio);
  const textOnlyCount = () => slides.reduce((n, s) => n + (isTextOnlySlide(s) ? 1 : 0), 0);
  let currentText = textOnlyCount();
  if (currentText >= minText) return slides;

  const candidates = [];
  slides.forEach((slide, idx) => {
    if (!slide || typeof slide !== 'object' || isTextOnlySlide(slide)) return;
    const family = layoutFamily(slide.layout);
    const isBg = slide.backgroundImage === true && BACKGROUND_IMAGE_LAYOUTS.has(slide.layout);
    const isRegularImage = ['picture_with_caption','picture_with_caption_reverse','blank'].includes(family);
    const isCaptionBodyImage = family === 'content_with_caption' && slide.bodyUseImage === true;
    const priority = isRegularImage ? 0 : isCaptionBodyImage ? 1 : isBg ? 2 : 3;
    candidates.push({ idx, priority });
  });
  candidates.sort((a, b) => a.priority - b.priority || a.idx - b.idx);

  for (const { idx } of candidates) {
    if (currentText >= minText) break;
    slides[idx] = convertImageSlideToText(slides[idx]);
    currentText = textOnlyCount();
  }
  if (currentText < minText) {
    console.log(`\x1b[33m[Mix] ⚠️  Could not reach ${Math.round(minRatio * 100)}% text-only (have ${currentText}/${total})\x1b[0m`);
  } else {
    console.log(`\x1b[36m[Mix] ℹ️  Ensured ≥${Math.round(minRatio * 100)}% text-only slides (${currentText}/${total})\x1b[0m`);
  }
  return slides;
}

function enforceNoMoreThanTwoSameTypeInRow(slides) {
  let fixes = 0;
  const NBSP = '\u00A0';

  const toCaptionSlide = (slide) => {
    const base = stripAllImageFields(slide);
    const original = Array.isArray(slide.content) ? slide.content.map(String) : [];
    const caption = (original[0] || base.title || '').trim() || NBSP;
    const rest = original.slice(1).map(s => s.trim()).filter(Boolean);
    const body = rest.length ? rest.map(t => `• ${t}`).join('\n') : NBSP;
    base.layout = slide.layout?.startsWith('1_') ? '1_content_with_caption' : 'content_with_caption';
    base.content = [caption, body];
    return base;
  };

  for (let i = 2; i < slides.length; i++) {
    const fa = layoutFamily(slides[i - 2]?.layout);
    const fb = layoutFamily(slides[i - 1]?.layout);
    const fc = layoutFamily(slides[i]?.layout);
    if (!fa || !fb || !fc) continue;
    if (fa !== fb || fb !== fc) continue;

    const c = slides[i];
    if (!c || typeof c !== 'object') continue;

    if (!isTextOnlySlide(c)) { slides[i] = convertImageSlideToText(c); fixes++; continue; }
    if (fc === 'title_and_content') { slides[i] = toCaptionSlide(c); fixes++; continue; }
    const base = stripAllImageFields(c);
    base.layout = c.layout?.startsWith('1_') ? '1_title_and_content' : 'title_and_content';
    if (!Array.isArray(base.content)) base.content = [];
    slides[i] = base;
    fixes++;
  }
  if (fixes > 0) console.log(`\x1b[36m[Mix] ℹ️  Broke ${fixes} run(s) of 3+ same slide type\x1b[0m`);
  return slides;
}

function enforceImageLayoutAlternation(slides) {
  const FAMILIES = ['picture_with_caption', 'picture_with_caption_reverse', 'content_with_caption'];
  const NBSP = '\u00A0';
  let imageIdx = 0;
  let fixed = 0;

  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    if (!slide) continue;
    const family = layoutFamily(slide.layout);
    if (!FAMILIES.includes(family)) continue;
    const isLight = slide.layout.startsWith('1_');
    const targetFamily = FAMILIES[imageIdx % FAMILIES.length];
    const targetLayout = isLight ? `1_${targetFamily}` : targetFamily;

    if (slide.layout !== targetLayout) {
      slide.layout = targetLayout;
      fixed++;
      if (targetFamily === 'content_with_caption') {
        slide.bodyUseImage = true;
        if (!Array.isArray(slide.content) || slide.content.length === 0) {
          slide.content = [slide.title || NBSP, NBSP];
        } else if (slide.content.length === 1) {
          slide.content = [slide.content[0] || NBSP, NBSP];
        }
      }
      if (family === 'content_with_caption' && targetFamily !== 'content_with_caption') {
        delete slide.bodyUseImage;
        if (Array.isArray(slide.content) && slide.content.length >= 2) {
          const caption = String(slide.content[0] || '').trim();
          const body    = String(slide.content[1] || '').trim();
          slide.content = [caption, body].filter(Boolean);
        }
      }
    }
    imageIdx++;
  }
  if (fixed > 0) console.log(`\x1b[36m[Mix] ℹ️  Alternated ${fixed} image slide(s) across image layout families\x1b[0m`);
  return slides;
}

function enforceNoMoreThanThreeDarkInRow(slides) {
  let fixes = 0;
  const hasLightVariant = new Set(['title_and_content','content_with_caption','picture_with_caption','picture_with_caption_reverse','two_content','comparison']);
  const isDark = (s) => s?.layout && !s.layout.startsWith('1_');

  for (let pass = 0; pass < 20; pass++) {
    let foundViolation = false;
    let darkCount = 0;

    for (let i = 0; i < slides.length; i++) {
      darkCount = isDark(slides[i]) ? darkCount + 1 : 0;
      if (darkCount < 4) continue;

      let converted = false;
      for (const offset of [1, 2, 0, 3]) {
        const target = i - offset;
        if (target < 0 || target >= slides.length || !isDark(slides[target])) continue;
        const base = layoutFamily(slides[target].layout);
        if (hasLightVariant.has(base)) {
          slides[target] = { ...slides[target], layout: `1_${slides[target].layout}` };
          fixes++;
          converted = true;
          foundViolation = true;
          break;
        }
      }
      if (converted) {
        let recount = 0;
        for (let j = i; j >= 0 && isDark(slides[j]); j--) recount++;
        darkCount = isDark(slides[i]) ? recount : 0;
      }
    }
    if (!foundViolation) break;
  }
  if (fixes > 0) console.log(`\x1b[36m[Mix] ℹ️  Converted ${fixes} dark slide(s) to light to prevent 4+ dark in a row\x1b[0m`);
  return slides;
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Run all slide-mix enforcement rules in order.
 * @param {Array} slides
 * @returns {Array}
 */
export function enforceSlideRules(slides) {
  slides = enforceTitleSlideSubtitle(slides);
  slides = enforceQuoteSlideContent(slides);
  slides = enforceOnlyOneQuestionsAndSources(slides);
  slides = enforceQuestionsAndSourcesLayouts(slides);
  slides = enforceBigNumberAndQuotePresence(slides);
  slides = promoteShortTextSlides(slides);
  slides = enforceMinimumImageRatio(slides);
  slides = convertShortCaptionSlides(slides);
  slides = enforceMinimumTextOnlyRatio(slides, 0.30);
  slides = enforceNoMoreThanTwoSameTypeInRow(slides);
  slides = enforceImageLayoutAlternation(slides);
  slides = enforceNoMoreThanThreeDarkInRow(slides);
  return slides;
}
