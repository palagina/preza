import fetch from 'node-fetch';

/**
 * Search for a relevant image using Pexels
 * @param {string} query - Search keywords
 * @param {Set} usedPhotoIds - Set of already used photo IDs to avoid duplicates
 * @param {Object} options - Search options
 * @returns {Promise<Object|null>} Image data or null if not found
 */
export async function searchImage(query, usedPhotoIds = new Set(), options = {}) {
  if (!query) {
    console.log('[ImageService] Skipping - no query provided');
    return null;
  }

  const apiKey = process.env.PEXELS_API_KEY;
  if (!apiKey) {
    console.log('[ImageService] Skipping - no Pexels API key configured');
    return null;
  }

  const { orientation = 'landscape', size = 'large' } = options;

  try {
    console.log(`[Pexels] 🔎 API search query: "${query}"`);
    const searchUrl = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=5&orientation=${orientation}&size=${size}`;

    const response = await fetch(searchUrl, {
      headers: {
        'Authorization': apiKey
      }
    });

    if (!response.ok) {
      console.log(`[Pexels] API error: ${response.status} ${response.statusText}`);
      return null;
    }

    const data = await response.json();

    if (data.photos && data.photos.length > 0) {
      // Find first photo that hasn't been used yet
      const photo = data.photos.find(p => !usedPhotoIds.has(`pexels-${p.id}`)) || data.photos[0];

      console.log(`[Pexels] ✅ Found photo by ${photo.photographer} (ID: ${photo.id}) for query: "${query}"`);
      console.log(`         🔗 Photo link: ${photo.url}`);
      
      return {
        url: photo.src.large,
        downloadUrl: photo.src.original,
        credit: `Photo by ${photo.photographer} on Pexels`,
        creditUrl: photo.url,
        photographerId: photo.photographer_id,
        photoId: `pexels-${photo.id}`,
        provider: 'pexels',
        searchQuery: query
      };
    }

    console.log(`[Pexels] ❌ No photos found for query: "${query}"`);
    return null;
  } catch (error) {
    console.log(`[Pexels] Error searching for "${query}":`, error.message);
    return null;
  }
}

/**
 * Download image and convert to base64 for embedding in PPTX
 * @param {string} imageUrl - URL of the image to download
 * @returns {Promise<string|null>} Base64 encoded image data URI
 */
export async function downloadImageAsBase64(imageUrl) {
  try {
    const response = await fetch(imageUrl);
    if (!response.ok) {
      console.log(`[ImageService] Download failed: ${response.status} ${response.statusText}`);
      return null;
    }
    
    const buffer = await response.buffer();
    const base64 = buffer.toString('base64');
    
    const contentType = response.headers.get('content-type') || 'image/jpeg';
    
    return `data:${contentType};base64,${base64}`;
  } catch (error) {
    console.log(`[ImageService] Download error:`, error.message);
    return null;
  }
}
