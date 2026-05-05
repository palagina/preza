# Pexels Image Integration - Setup Complete ✅

AI-powered image selection with Pexels stock photos has been integrated into Preza!

---

## What Was Implemented

✅ **Image Service** (`backend/imageService.js`) - Pexels API integration  
✅ **Prompts Updated** (`backend/prompts.js`) - AI now suggests image keywords  
✅ **Server Integration** (`backend/server.js`) - Automatic image fetching  
✅ **Type Definitions** (`frontend/src/types/index.ts`) - Added imageSearch & imageCredit  
✅ **PPTX Generator** (`frontend/src/lib/pptxGenerator.ts`) - Image credits in speaker notes

---

## Setup Instructions

### 1. Get Pexels API Key (FREE)

1. Go to https://www.pexels.com/api/
2. Click **"Get Started"**
3. Sign up for a free account
4. Create a new API key
5. Copy your API key

### 2. Add to Environment Variables

**Backend `.env` file:**
```env
PEXELS_API_KEY=your_actual_api_key_here
```

**Render Dashboard** (for production):
1. Go to your backend service
2. Environment → Add Environment Variable
3. Key: `PEXELS_API_KEY`
4. Value: Your Pexels API key
5. Save & redeploy

### 3. Test Locally

```bash
# Start backend
cd backend
npm start

# Generate a presentation
# Images will be automatically fetched for relevant slides!
```

---

## How It Works

### 1. **Gemini Suggests Images**
When generating slides, Gemini AI now adds `imageSearch` keywords:
```json
{
  "title": "Digital Transformation",
  "layout": "image_text",
  "content": ["Key benefits", "Implementation steps"],
  "imageSearch": "technology innovation digital"
}
```

### 2. **Backend Fetches from Pexels**
For each slide with `imageSearch`:
- Searches Pexels for matching images
- Downloads the best match
- Converts to base64
- Embeds in presentation

### 3. **Credits Added**
Image attribution is automatically added to speaker notes:
```
Photo by John Doe on Pexels
```

---

## Example Output

**User Input:** "Create a presentation about teamwork"

**AI Generates:**
- Slide 1: Title slide (no image)
- Slide 2: `imageSearch: "business team collaboration"` → Gets team photo
- Slide 3: `imageSearch: "office workspace modern"` → Gets office photo
- Slide 4: Bullet points (no image)
- Slide 5: `imageSearch: "success celebration"` → Gets celebration photo

**Result:** Professional presentation with relevant, license-free stock photos!

---

## API Limits

| Plan | Requests | Cost |
|------|----------|------|
| **Free** | Unlimited | FREE |
| Rate Limit | 200/hour, 20,000/month | FREE |

Pexels is **completely free** with unlimited requests! No credit card required.

---

## Benefits

✅ **License-Free** - All Pexels images are free for commercial use  
✅ **No Attribution Required** - Optional (but we add it for transparency)  
✅ **High Quality** - Professional stock photography  
✅ **Automatic** - Users don't need to search for images  
✅ **Contextual** - AI selects relevant search terms  
✅ **Cost-Effective** - Completely free!

---

## Configuration

### Adjust Image Frequency

In `backend/prompts.js`, change the percentage of slides with images:

```javascript
// Current: 30-50% of slides
"Include imageSearch for 30-50% of slides..."

// More images:
"Include imageSearch for 50-70% of slides..."

// Fewer images:
"Include imageSearch for 20-30% of slides..."
```

### Skip Images (Optional)

To disable image fetching temporarily, remove or comment out `PEXELS_API_KEY` from `.env`.

---

## Troubleshooting

### "No images added"
- ✅ Check `PEXELS_API_KEY` is set correctly
- ✅ Verify API key is active at https://www.pexels.com/api/
- ✅ Check backend logs for error messages

### "Image search failed"
- Pexels API might be temporarily down
- Check rate limits (200/hour)
- Try more generic search terms

### "Download error"
- Network connectivity issue
- Image URL expired (rare)
- Server timeout - check backend logs

---

## Next Steps (Optional Enhancements)

1. **Cache popular images** - Store commonly used images
2. **Image quality settings** - Let users choose resolution
3. **Fallback images** - Default placeholder if search fails
4. **User preference** - "Professional" vs "Creative" style
5. **Premium tier** - Add DALL-E custom image generation

---

## Cost Comparison with Alternatives

| Service | Cost | Quality | License |
|---------|------|---------|---------|
| **Pexels** | FREE | ⭐⭐⭐⭐ | ✅ Free |
| Unsplash | FREE (50/hr) | ⭐⭐⭐⭐⭐ | ✅ Free |
| DALL-E 3 | $0.04/image | ⭐⭐⭐⭐⭐ | ✅ Free |
| Getty Images | $100-500/image | ⭐⭐⭐⭐⭐ | ❌ Licensed |

---

**Status**: ✅ Ready to use!  
**Setup Time**: ~5 minutes  
**Cost**: $0.00

*Last Updated: December 13, 2025*
