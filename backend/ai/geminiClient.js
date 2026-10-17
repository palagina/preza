// Optional helper for Gemini (Google Generative) model.
// This module attempts to dynamically import the official package only when used.
export async function generateWithGemini({ systemPrompt, userPrompt, modelName = 'gemini-2.5-flash', maxRetries = 2, generationConfig = {} }) {
  if (!process.env.GEMINI_API_KEY) {
    const err = new Error('GEMINI_API_KEY not configured');
    err.status = 500;
    throw err;
  }

  let GoogleGenerativeAI;
  try {
    ({ GoogleGenerativeAI } = await import('@google/generative-ai'));
  } catch (importErr) {
    const e = new Error('Google Generative AI client not installed');
    e.cause = importErr;
    e.status = 500;
    throw e;
  }

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const model = genAI.getGenerativeModel({
    model: modelName,
    generationConfig: { responseMimeType: 'application/json', ...generationConfig },
  });

  let retries = 0;
  while (retries <= maxRetries) {
    try {
      const result = await model.generateContent(`${systemPrompt}\n\n${userPrompt}`);
      const response = await result.response;
      const text = await response.text();
      if (!text || typeof text !== 'string') {
        throw new Error('Gemini returned empty content');
      }
      return { generatedText: text, usedModel: modelName };
    } catch (err) {
      const isTransient = err?.status === 429 || err?.status === 503 || err?.message?.includes('overloaded');
      if (isTransient) {
        retries++;
        const delay = Math.min(2000 * Math.pow(2, retries - 1), 16000);
        await new Promise(r => setTimeout(r, delay));
        continue;
      }
      throw err;
    }
  }

  throw new Error('Gemini generation failed after retries');
}
