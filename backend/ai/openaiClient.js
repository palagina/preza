// Helper for generating presentations with OpenAI
export async function generateWithOpenAI({ openai, systemPrompt, userPrompt, model = 'gpt-6-luna', maxRetries = 3, opts = {} }) {
  if (!openai) throw new Error('OpenAI client instance required');

  const exponentialDelay = (retryCount) => {
    const baseDelay = 2000;
    const maxDelay = 16000;
    const delay = Math.min(baseDelay * Math.pow(2, retryCount), maxDelay);
    return new Promise(resolve => setTimeout(resolve, delay));
  };

  let retries = 0;
  while (retries <= maxRetries) {
    try {
      // Use the Responses API (supports gpt-5.x and all current models)
      // json_object format is deprecated on gpt-5.x; the system prompt enforces JSON output
      const response = await openai.responses.create({
        model,
        instructions: systemPrompt,
        input: userPrompt,
        text: { format: { type: 'json_object' } },
        // gpt-6-luna: temperature/top_p only accepted at reasoning effort 'none'
        reasoning: { effort: 'none' },
        temperature: opts.temperature ?? 0.9,
        top_p: opts.top_p ?? 0.95,
        max_output_tokens: opts.max_tokens ?? 4096,
      });

      const generatedText = response?.output_text;
      if (!generatedText || typeof generatedText !== 'string') {
        throw new Error('OpenAI returned empty content');
      }

      return { generatedText, usedModel: model };
    } catch (err) {
      const isRateLimit = err?.status === 429 || err?.message?.includes('rate limit') || err?.message?.includes('quota');
      const isServiceUnavailable = err?.status === 503 || err?.message?.includes('503') || err?.message?.includes('overloaded');
      const isNetworkError = !err?.status && (
        err?.message?.includes('Premature close') ||
        err?.message?.includes('ECONNRESET') ||
        err?.message?.includes('ETIMEDOUT') ||
        err?.message?.includes('ENOTFOUND') ||
        err?.message?.includes('fetch failed') ||
        err?.message?.includes('network') ||
        err?.message?.includes('socket hang up')
      );

      if (isRateLimit || isServiceUnavailable || isNetworkError) {
        retries++;
        if (retries > maxRetries) {
          const status = isRateLimit ? 429 : isServiceUnavailable ? 503 : 502;
          const msg = isNetworkError ? 'Network error communicating with OpenAI, please try again' : 'OpenAI service temporarily unavailable';
          const e = new Error(msg);
          e.status = status;
          throw e;
        }

        await exponentialDelay(retries - 1);
        continue;
      }

      // JSON parse related errors should bubble up to allow caller to attempt repair
      throw err;
    }
  }

  throw new Error('OpenAI generation failed');
}
