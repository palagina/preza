import { searchImage, downloadImageAsBase64 } from '../imageService.js';

const IMAGE_LAYOUTS          = ['picture_with_caption', '1_picture_with_caption', 'picture_with_caption_reverse', '1_picture_with_caption_reverse', 'blank'];
const USER_IMAGE_LAYOUTS     = ['picture_with_caption', '1_picture_with_caption', 'picture_with_caption_reverse', '1_picture_with_caption_reverse'];
const CAPTION_BODY_IMAGE_LAYOUTS = ['content_with_caption', '1_content_with_caption'];
const BACKGROUND_IMAGE_LAYOUTS   = ['section_header'];

const IMAGE_LAYOUTS_MAP = {
  picture_with_caption:          'title_and_content',
  '1_picture_with_caption':      '1_title_and_content',
  picture_with_caption_reverse:  'title_and_content',
  '1_picture_with_caption_reverse': '1_title_and_content',
  blank:                         'title_and_content',
};

/**
 * Validate AI-assigned user image references.
 * Clears hallucinated indices and prevents duplicate or out-of-bounds use.
 *
 * @param {Array} slides
 * @param {Array} userImages  - Base64 images from req.body.images
 * @returns {Array} Same slides array, mutated in place
 */
export function validateUserImageRefs(slides, userImages) {
  const actualCount = Array.isArray(userImages) ? userImages.length : 0;

  if (actualCount === 0) {
    const cleared = [];
    slides.forEach((slide, idx) => {
      if (slide.useImage && slide.imageIndex !== undefined) {
        cleared.push(slide.title || `Slide ${idx + 1}`);
        slide.useImage = false;
        delete slide.imageIndex;
      }
    });
    if (cleared.length > 0) {
      console.log(`\x1b[33m[Images] ⚠️  Ignoring ${cleared.length} hallucinated user image ref(s): ${cleared.join(', ')}\x1b[0m`);
    }
    return slides;
  }

  const usedIndices = new Set();
  slides.forEach((slide, idx) => {
    if (!slide.useImage || slide.imageIndex === undefined) return;
    const index = slide.imageIndex;
    const title = (slide.title || `Slide ${idx + 1}`).toLowerCase();

    const isSpecialSlide = title.includes('source') || title.includes('reference') ||
      title.includes('bibliograph') || title.includes('question') ||
      title === 'q&a' || title === 'qa';
    if (isSpecialSlide) {
      slide.useImage = false;
      delete slide.imageIndex;
      return;
    }

    if (index < 0 || index >= actualCount) {
      console.log(`\x1b[33m[Images] ⚠️  Invalid imageIndex ${index} for slide "${title}" (only ${actualCount} image(s)) - clearing\x1b[0m`);
      slide.useImage = false;
      delete slide.imageIndex;
    } else if (usedIndices.has(index)) {
      console.log(`\x1b[33m[Images] ⚠️  Duplicate use of user image index ${index} on slide "${title}" - clearing\x1b[0m`);
      slide.useImage = false;
      delete slide.imageIndex;
      if (IMAGE_LAYOUTS.includes(slide.layout)) {
        slide.layout = IMAGE_LAYOUTS_MAP[slide.layout] || 'title_and_content';
      }
    } else {
      usedIndices.add(index);
    }
  });

  return slides;
}

/**
 * Embed user-uploaded images and fetch Pexels stock photos for slides that need them.
 *
 * @param {Array} slides
 * @param {Array} userImages - Base64 images from req.body.images
 * @returns {Promise<Array>} Enriched slides
 */
export async function enrichSlidesWithImages(slides, userImages) {
  const actualCount = Array.isArray(userImages) ? userImages.length : 0;

  // Auto-enable background images for section headers (not first slide)
  slides.forEach((slide, idx) => {
    if (!slide || typeof slide !== 'object') return;
    if (!BACKGROUND_IMAGE_LAYOUTS.includes(slide.layout)) return;
    const hasTitle = typeof slide.title === 'string' && slide.title.trim().length > 0;
    if (!hasTitle || slide.backgroundImage === false || idx === 0) return;
    slide.backgroundImage = true;
  });

  // ── Embed user-uploaded images ────────────────────────────────────────────
  if (actualCount > 0) {
    // Pass 1: embed imageData for AI-assigned slides
    const embeddedIndices = new Set();
    slides.forEach((slide, idx) => {
      if (!slide.useImage || slide.imageIndex === undefined) return;
      const index = slide.imageIndex;
      if (index >= 0 && index < actualCount) {
        slide.imageData = userImages[index];
        embeddedIndices.add(index);
        console.log(`\x1b[36m[Images] 📎 Embedded user image ${index} → slide ${idx + 1} ("${slide.title}")\x1b[0m`);
      }
    });

    // Pass 2: distribute unassigned user images to eligible slides
    const unusedIndices = [];
    for (let i = 0; i < actualCount; i++) {
      if (!embeddedIndices.has(i)) unusedIndices.push(i);
    }
    if (unusedIndices.length > 0) {
      console.log(`\x1b[33m[Images] ⚠️  ${unusedIndices.length} user image(s) not assigned by AI — distributing\x1b[0m`);
      const eligibleSlides = slides.filter(s => {
        if (!s || !USER_IMAGE_LAYOUTS.includes(s.layout) || s.imageData) return false;
        const t = (s.title || '').toLowerCase();
        return !t.includes('source') && !t.includes('reference') &&
               !t.includes('question') && !t.includes('bibliograph');
      });
      unusedIndices.forEach((imgIndex, i) => {
        if (i < eligibleSlides.length) {
          const slide = eligibleSlides[i];
          slide.useImage    = true;
          slide.imageIndex  = imgIndex;
          slide.imageData   = userImages[imgIndex];
          delete slide.imageSearch;
          delete slide.imageSearchUsed;
          console.log(`\x1b[36m[Images] 📎 Distributed user image ${imgIndex} → slide "${slide.title}"\x1b[0m`);
        } else {
          console.log(`\x1b[33m[Images] ⚠️  No eligible slide for user image ${imgIndex} — not used\x1b[0m`);
        }
      });
    }

    const slidesWithUserImages = slides.filter(s => s.useImage && s.imageData).length;
    if (slidesWithUserImages > 0) {
      console.log(`\x1b[36m[Images] 📁 Using ${slidesWithUserImages} user-uploaded image(s) (priority)\x1b[0m`);
    }
  }

  // ── Stock photos via Pexels ───────────────────────────────────────────────
  if (!process.env.PEXELS_API_KEY) {
    // No API key: replace unfilled image layouts with text fallbacks
    slides.forEach((slide) => {
      if (IMAGE_LAYOUTS.includes(slide.layout) && !slide.useImage && !slide.imageData) {
        slide.layout = IMAGE_LAYOUTS_MAP[slide.layout] || 'title_and_content';
        delete slide.imageSearch;
        delete slide.imageSearchUsed;
      }
    });
    return slides;
  }

  // Auto-generate imageSearch for slides that need images but lack keywords
  const presentationTitle = slides[0]?.title || '';
  let autoGeneratedCount = 0;
  slides.forEach((slide) => {
    const needsStockImage =
      IMAGE_LAYOUTS.includes(slide.layout) ||
      (CAPTION_BODY_IMAGE_LAYOUTS.includes(slide.layout) && slide.bodyUseImage === true);
    if (!needsStockImage || slide.useImage || (slide.imageSearch && slide.imageSearch.trim() !== '')) return;

    const fallback = [presentationTitle, slide.title, Array.isArray(slide.content) ? slide.content[0] : '']
      .filter(Boolean)
      .join(' ')
      .substring(0, 200);
    slide.imageSearch = fallback;
    autoGeneratedCount++;
  });
  if (autoGeneratedCount > 0) {
    console.log(`\x1b[33m[Images] ⚠️  AI forgot imageSearch for ${autoGeneratedCount} slide(s) - auto-generated\x1b[0m`);
  }

  const usedPhotoIds = new Set();

  // Collect slides that still need stock images
  const slidesNeedingImages = [];
  slides.forEach((slide, index) => {
    const needsStockImage =
      IMAGE_LAYOUTS.includes(slide.layout) ||
      (CAPTION_BODY_IMAGE_LAYOUTS.includes(slide.layout) && slide.bodyUseImage === true) ||
      (BACKGROUND_IMAGE_LAYOUTS.includes(slide.layout) && slide.backgroundImage === true);
    if (!slide.useImage && needsStockImage && slide.imageSearch && !slide.imageData) {
      slidesNeedingImages.push({ slide, index });
    }
  });

  if (slidesNeedingImages.length === 0) {
    console.log('\x1b[36m[Images] ℹ️  No stock photos needed (slides use user images or text-only layouts)\x1b[0m');
  } else {
    // Group by search query to deduplicate API calls
    const queryGroups = {};
    slidesNeedingImages.forEach(({ slide, index }) => {
      const query = slide.imageSearch.toLowerCase().trim();
      if (!queryGroups[query]) queryGroups[query] = [];
      queryGroups[query].push({ slide, index });
    });

    const uniqueQueries = Object.keys(queryGroups);
    const queryPromises = uniqueQueries.map(async (query) => {
      const slidesForQuery = queryGroups[query];
      const fetchedImages  = [];
      try {
        for (let i = 0; i < slidesForQuery.length; i++) {
          const imageData = await searchImage(query, usedPhotoIds, { orientation: 'landscape', size: 'large' });
          if (!imageData) break;
          const base64Image = await downloadImageAsBase64(imageData.url);
          if (!base64Image) continue;
          if (imageData.photoId) usedPhotoIds.add(imageData.photoId);
          fetchedImages.push({
            imageData:    base64Image,
            credit:       imageData.credit,
            creditUrl:    imageData.creditUrl,
            searchQuery:  imageData.searchQuery || query,
          });
        }
      } catch (error) {
        console.error(`\x1b[31m[Images] ✗ Failed to fetch images for query "${query}": ${error.message}\x1b[0m`);
      }
      return { query, slidesForQuery, fetchedImages };
    });

    const queryResults = await Promise.all(queryPromises);

    let successCount = 0;
    queryResults.forEach(({ slidesForQuery, fetchedImages }) => {
      slidesForQuery.forEach(({ slide, index }, i) => {
        if (!fetchedImages[i]) return;
        const isCaptionBodyImage = CAPTION_BODY_IMAGE_LAYOUTS.includes(slide.layout) && slide.bodyUseImage === true;
        slides[index] = {
          ...slide,
          ...(isCaptionBodyImage ? {} : { useImage: true }),
          imageData:       fetchedImages[i].imageData,
          imageCredit:     fetchedImages[i].credit,
          imageCreditUrl:  fetchedImages[i].creditUrl,
          imageSearchUsed: fetchedImages[i].searchQuery,
        };
        successCount++;
      });
    });

    if (successCount > 0) {
      console.log(`\x1b[32m[Images] ✓ Added ${successCount} unique stock photo(s)\x1b[0m`);
      queryResults.forEach(({ query, slidesForQuery, fetchedImages }) => {
        slidesForQuery.forEach(({ slide, index }, i) => {
          const credit = fetchedImages[i]?.credit || '✗ no image found';
          console.log(`\x1b[36m[Images]   Slide ${index + 1} (${slide.layout}): "${query}" → ${credit}\x1b[0m`);
        });
      });
    } else {
      console.log(`\x1b[33m[Images] ⚠️  No photos added (all ${slidesNeedingImages.length} requests failed)\x1b[0m`);
    }
  }

  // ── Remove duplicate imageData across all slides ──────────────────────────
  const seenImageData = new Map();
  let duplicatesRemoved = 0;
  slides.forEach((slide, index) => {
    if (!slide?.imageData) return;
    const data = slide.imageData;
    const len  = data.length;
    const hash = `${len}:${data.substring(0, 50)}:${data.substring(Math.floor(len / 2), Math.floor(len / 2) + 50)}:${data.substring(len - 50)}`;
    if (seenImageData.has(hash)) {
      console.log(`\x1b[33m[Images] ⚠️  Duplicate image on slide ${index + 1} (same as ${seenImageData.get(hash) + 1}) - removing\x1b[0m`);
      delete slide.imageData; delete slide.imageCredit; delete slide.imageCreditUrl; delete slide.imageSearchUsed;
      if (slide.useImage) slide.useImage = false;
      delete slide.imageIndex;
      duplicatesRemoved++;
    } else {
      seenImageData.set(hash, index);
    }
  });
  if (duplicatesRemoved > 0) console.log(`\x1b[33m[Images] ⚠️  Removed ${duplicatesRemoved} duplicate image(s)\x1b[0m`);

  // ── Replace unfilled image layouts with text fallbacks ────────────────────
  let replacedCount = 0;
  slides.forEach((slide) => {
    if (IMAGE_LAYOUTS.includes(slide.layout) && !slide.useImage && !slide.imageData) {
      slide.layout = IMAGE_LAYOUTS_MAP[slide.layout] || 'title_and_content';
      delete slide.imageSearch;
      delete slide.imageSearchUsed;
      replacedCount++;
    }
  });

  // Revert background images on section headers where no photo was fetched
  let removedBgCount = 0;
  slides.forEach((slide) => {
    if (!slide || !BACKGROUND_IMAGE_LAYOUTS.includes(slide.layout) || slide.backgroundImage !== true) return;
    if (!slide.imageData) {
      delete slide.backgroundImage;
      delete slide.imageSearch; delete slide.imageSearchUsed;
      delete slide.imageCredit; delete slide.imageCreditUrl;
      slide.useImage = false;
      removedBgCount++;
    }
  });
  if (removedBgCount > 0) {
    console.log(`\x1b[33m[Images] ⚠️  Removed background images from ${removedBgCount} section header(s) (no photo available)\x1b[0m`);
  }

  return slides;
}
