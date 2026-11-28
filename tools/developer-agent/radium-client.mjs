/** Radium Cloud API client.
 *  Uses the Anthropic Messages-compatible endpoint.
 *  All content is sanitized before sending. API key from env only. */
import { config, resolveApiKey, sanitize } from './config.mjs';

export class RadiumClient {
  constructor({ fetchImpl = globalThis.fetch, env = process.env } = {}) {
    this.fetchImpl = fetchImpl;
    this.apiKey = resolveApiKey(env, env === process.env);
    this.baseUrl = config.radium.baseUrl;
  }

  isAvailable() { return this.apiKey !== null; }

  /** Send a messages request to Radium Cloud.
   *  @param {string} model - e.g. 'tycho-1.0'
   *  @param {string} systemPrompt - sanitized system instruction
   *  @param {string} userContent - sanitized user message
   *  @param {number} maxTokens - max output tokens
   *  @returns {{ content: string, inputTokens: number, outputTokens: number, model: string, stopReason: string }}
   */
  async complete(model, systemPrompt, userContent, maxTokens = 1024, { signal } = {}) {
    if (!this.apiKey) throw new Error('RADIUM_API_KEY_MISSING');
    const spec = config.radium.models[model];
    if (!spec) throw new Error(`UNKNOWN_MODEL: ${model}`);
    maxTokens = Math.min(maxTokens, spec.maxOutput);

    const body = {
      model,
      max_tokens: maxTokens,
      system: sanitize(systemPrompt),
      messages: [{ role: 'user', content: sanitize(userContent) }],
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), config.radium.requestTimeoutMs);

    try {
      const response = await this.fetchImpl(`${this.baseUrl}/v1/messages`, {
        method: 'POST',
        redirect: 'error',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify(body),
        signal: signal ? AbortSignal.any([signal, controller.signal]) : controller.signal,
      });

      if (!response.ok) throw new Error(`RADIUM_HTTP_${response.status}`);

      const data = await response.json();
      const content = (data.content ?? []).filter(b => b.type === 'text').map(b => b.text).join('');
      const usage = data.usage ?? {};
      const hasCount = count => Number.isSafeInteger(count) && count >= 0;
      const usageKnown = hasCount(usage.input_tokens) && hasCount(usage.output_tokens);
      const inputTokens = [usage.input_tokens, usage.cache_read_input_tokens, usage.cache_creation_input_tokens]
        .filter(hasCount).reduce((total, count) => total + count, 0);

      return {
        content,
        inputTokens,
        outputTokens: hasCount(usage.output_tokens) ? usage.output_tokens : 0,
        usageKnown,
        model: data.model ?? model,
        stopReason: data.stop_reason ?? 'unknown',
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}
