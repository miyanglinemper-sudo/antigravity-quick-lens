'use strict';

/**
 * Custom API Provider Adapter Example for Antigravity Quick Lens.
 *
 * Configure in ~/.gemini/config/quick_lens.json:
 * {
 *   "translate": {
 *     "provider": "custom",
 *     "protocol": "custom-adapter",
 *     "customAdapterPath": "/absolute/path/to/my-provider.cjs",
 *     "baseUrl": "https://your-internal-gateway.example.com/translate",
 *     "apiKey": "YOUR_TOKEN"
 *   }
 * }
 */

/**
 * @param {object} ctx
 * @param {string} ctx.text         Selected English term or code identifier
 * @param {string[]} ctx.tokens     Auto-split identifier tokens (e.g. ["prev", "aux", "open", "state"])
 * @param {string} ctx.context      Surrounding sentence context (<= 260 chars)
 * @param {object} ctx.config       Resolved translate config (including apiKey, baseUrl, model)
 * @param {string} ctx.systemPrompt Recommended dictionary system prompt
 * @param {string} ctx.userPrompt   Formatted user prompt
 * @returns {Promise<{term_zh: string, kind?: string, parts?: string, context_note?: string}>}
 */
async function translate(ctx) {
  const response = await fetch(ctx.config.baseUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(ctx.config.apiKey ? { Authorization: `Bearer ${ctx.config.apiKey}` } : {}),
    },
    body: JSON.stringify({
      term: ctx.text,
      tokens: ctx.tokens,
      context: ctx.context,
      model: ctx.config.model,
    }),
  });

  if (!response.ok) {
    throw new Error(`Gateway returned HTTP ${response.status}`);
  }

  const data = await response.json();
  return {
    term_zh: data.translation || ctx.text,
    kind: ctx.tokens.length >= 2 ? '代码变量' : '技术术语',
    parts: data.parts || '',
    context_note: data.note || '',
  };
}

module.exports = { translate };
