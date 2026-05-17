/**
 * Content moderation via the OpenAI Moderations API.
 * @param {import('openai').default | null} openai - OpenAI client instance (may be null)
 * @param {string} text - Text to moderate
 */
export async function moderateContent(openai, text) {
  if (!openai) {
    console.log('⚠️  Moderation disabled (no OpenAI API key configured)');
    return { safe: true, flagged: false, skipped: true };
  }

  try {
    const moderation = await openai.moderations.create({
      input: text.substring(0, 32000),
    });

    const results = moderation.results[0];

    if (results.flagged) {
      const categories = Object.entries(results.categories)
        .filter(([, flagged]) => flagged)
        .map(([category]) => category);

      return {
        safe: false,
        flagged: true,
        categories,
        reason: `Content flagged for: ${categories.join(', ')}`,
      };
    }

    return { safe: true, flagged: false };
  } catch (error) {
    console.error('Moderation API error:', error.message || error);
    return { safe: true, flagged: false, error: 'Moderation check failed, proceeding with caution' };
  }
}
