# AI Image Integration for Presentations

## Goal
Add AI-powered image selection to presentations. Images should:
- Fit the context and support the content
- Be license-free (no copyright violations)
- Be automatically inserted into relevant slides

---

## Option 1: Free Stock Photo APIs ⭐ RECOMMENDED

### Best Services

#### **Unsplash API** (Top Choice)
- ✅ Free tier: 50 requests/hour
- ✅ High-quality professional photos
- ✅ No attribution required
- ✅ Commercial use allowed
- 📝 Signup: https://unsplash.com/developers

#### **Pexels API**
- ✅ Free unlimited requests
- ✅ No attribution required
- ✅ Commercial use allowed
- 📝 Signup: https://www.pexels.com/api/

#### **Pixabay API**
- ✅ Free tier available
- ✅ License-free images
- 📝 Signup: https://pixabay.com/api/docs/

---

## Implementation Plan

### Step 1: Update Gemini Prompt

**File**: `backend/prompts.js`

Add image search keywords to slide schema:

```javascript
{
  "title": "Slide Title",
  "layout": "image_text",
  "content": ["Point 1", "Point 2"],
  "imageSearch": "business meeting teamwork", // NEW: Search keyword for this slide
  "useImage": false,  // Will be populated by backend after image fetch
  "imageIndex": null,
  "imageCredit": null // For attribution
}
```

Update system prompt to instruct AI:
```javascript
`
For slides that would benefit from visuals, add an "imageSearch" field with 2-4 descriptive keywords:
- Examples: "business presentation office", "data analytics charts", "team collaboration meeting"
- Use generic, searchable terms
- Avoid trademarked terms or brand names
- Prefer: landscapes, concepts, business scenes
`
```

---

### Step 2: Create Image Service

**New File**: `backend/imageService.js`

```javascript
import fetch from 'node-fetch';

const UNSPLASH_ACCESS_KEY = process.env.UNSPLASH_ACCESS_KEY;

/**
 * Search for a relevant image using Unsplash API
 * @param {string} query - Search keywords (e.g., "business meeting")
 * @returns {Promise<Object|null>} Image data or null if not found
 */
export async function searchImage(query) {
  if (!query || !UNSPLASH_ACCESS_KEY) {
    console.log('[Images] Skipping image search - no API key');
    return null;
  }
  
  try {
    const response = await fetch(
      `https://api.unsplash.com/search/photos?` +
      `query=${encodeURIComponent(query)}` +
      `&per_page=1` +
      `&orientation=landscape` +
      `&content_filter=high`,
      {
        headers: {
          'Authorization': `Client-ID ${UNSPLASH_ACCESS_KEY}`
        }
      }
    );
    
    if (!response.ok) {
      console.error('[Images] API error:', response.status);
      return null;
    }
    
    const data = await response.json();
    
    if (data.results && data.results.length > 0) {
      const photo = data.results[0];
      
      // Trigger download endpoint (required by Unsplash API terms)
      if (photo.links?.download_location) {
        fetch(photo.links.download_location, {
          headers: { 'Authorization': `Client-ID ${UNSPLASH_ACCESS_KEY}` }
        }).catch(() => {});
      }
      
      return {
        url: photo.urls.regular, // 1080px width
        downloadUrl: photo.urls.full,
        credit: `Photo by ${photo.user.name} on Unsplash`,
        creditUrl: photo.user.links.html,
        base64: null // Will be populated if needed
      };
    }
    
    console.log('[Images] No results for query:', query);
    return null;
  } catch (error) {
    console.error('[Images] Search error:', error.message);
    return null;
  }
}

/**
 * Download image and convert to base64 for embedding
 * @param {string} imageUrl - URL of the image to download
 * @returns {Promise<string|null>} Base64 encoded image
 */
export async function downloadImageAsBase64(imageUrl) {
  try {
    const response = await fetch(imageUrl);
    if (!response.ok) return null;
    
    const buffer = await response.buffer();
    const base64 = buffer.toString('base64');
    
    // Determine MIME type from URL or default to JPEG
    const mimeType = imageUrl.includes('.png') ? 'image/png' : 'image/jpeg';
    
    return `data:${mimeType};base64,${base64}`;
  } catch (error) {
    console.error('[Images] Download error:', error.message);
    return null;
  }
}
```

---

### Step 3: Update Backend Server

**File**: `backend/server.js`

Add after Gemini generates slides:

```javascript
// After getting parsedResponse from Gemini:
console.log('[Images] Fetching images for slides...');

const slidesWithImages = await Promise.all(
  parsedResponse.slides.map(async (slide, index) => {
    // Skip if slide already has user-uploaded image or no search term
    if (slide.useImage || !slide.imageSearch) {
      return slide;
    }
    
    console.log(`[Images] Searching for slide ${index + 1}: "${slide.imageSearch}"`);
    
    const imageData = await searchImage(slide.imageSearch);
    
    if (imageData) {
      // Download and convert to base64 for embedding
      const base64Image = await downloadImageAsBase64(imageData.url);
      
      if (base64Image) {
        console.log(`[Images] ✅ Added image to slide ${index + 1}`);
        return {
          ...slide,
          useImage: true,
          imageData: base64Image,
          imageCredit: imageData.credit
        };
      }
    }
    
    console.log(`[Images] ⚠️ No image found for slide ${index + 1}`);
    return slide;
  })
);

// Replace parsedResponse.slides with slidesWithImages
parsedResponse.slides = slidesWithImages;
```

---

### Step 4: Environment Variables

**File**: `backend/.env`

Add:
```env
UNSPLASH_ACCESS_KEY=your_access_key_here
```

Get API key from: https://unsplash.com/developers

---

### Step 5: Frontend (Optional Enhancement)

**Display image credits in speaker notes:**

In `pptxGenerator.ts`, add to slide notes:
```typescript
if (slide.imageCredit) {
  speakerNotes += `\n\nImage: ${slide.imageCredit}`;
}
```

---

## Alternative: AI Image Generation

### Option 2A: DALL-E 3 (OpenAI)

**Cost**: ~$0.04 per image (1024x1024)

```javascript
// Using existing OpenAI client
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

async function generateImage(prompt) {
  const image = await openai.images.generate({
    model: "dall-e-3",
    prompt: `Professional presentation slide image: ${prompt}`,
    size: "1024x1024",
    quality: "standard",
    n: 1,
  });
  
  return image.data[0].url;
}
```

### Option 2B: Stability AI (Stable Diffusion)

**Cost**: ~$0.003 per image (cheaper!)

```javascript
// More cost-effective than DALL-E
// API: https://platform.stability.ai/
```

---

## Cost Comparison

| Method | Cost/Image | Quality | Speed | License |
|--------|------------|---------|-------|---------|
| **Unsplash** | Free (50/hr) | ⭐⭐⭐⭐⭐ | Fast | ✅ Free |
| **Pexels** | Free (unlimited) | ⭐⭐⭐⭐ | Fast | ✅ Free |
| **DALL-E 3** | $0.04 | ⭐⭐⭐⭐⭐ | Medium | ✅ Free |
| **Stability AI** | $0.003 | ⭐⭐⭐⭐ | Fast | ✅ Free |

---

## Recommendation

### Phase 1: Start with Unsplash (FREE)
1. Free and reliable
2. No legal concerns
3. Professional quality
4. Fast integration
5. No cost per presentation

### Phase 2: Add AI Generation (PREMIUM)
- Offer as paid upgrade: "Generate custom AI images (+$0.10)"
- Better context matching
- Unique images
- Toggle in settings

---

## Legal Considerations

### Unsplash License
- ✅ Free to use for commercial projects
- ✅ No permission needed
- ✅ Attribution optional (but nice)
- ❌ Can't sell photos as-is
- ❌ Can't compile into competitor service

### DALL-E License
- ✅ Full ownership of generated images
- ✅ Commercial use allowed
- ✅ No attribution needed

---

## Implementation Checklist

- [ ] Sign up for Unsplash API key
- [ ] Create `backend/imageService.js`
- [ ] Update `backend/prompts.js` to include imageSearch
- [ ] Update `backend/server.js` to fetch images
- [ ] Add `UNSPLASH_ACCESS_KEY` to .env
- [ ] Test with various slide types
- [ ] Add image credits to speaker notes
- [ ] Monitor API rate limits
- [ ] Consider fallback if API fails

---

## Future Enhancements

1. **Cache popular images** - Reduce API calls
2. **Smart image selection** - Multiple results, pick best
3. **User preference** - "More abstract" vs "More concrete"
4. **Image filters** - Color scheme matching
5. **Premium tier** - DALL-E custom generation

---

*Created: December 13, 2025*
