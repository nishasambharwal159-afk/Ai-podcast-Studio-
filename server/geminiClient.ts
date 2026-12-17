import { GoogleGenAI } from '@google/genai';

export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export const imageAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    retryOptions: {
      attempts: 1,
    },
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export function extractErrorDetails(err: unknown): string {
  if (!err) return '';
  if (typeof err === 'string') return err;
  const obj = err as {
    message?: string;
    body?: string;
    statusCode?: number;
    cause?: { message?: string; body?: string; statusCode?: number };
  };
  const parts = [
    obj.message,
    obj.body,
    obj.cause?.message,
    obj.cause?.body,
    obj.statusCode ? `status ${obj.statusCode}` : '',
    obj.cause?.statusCode ? `status ${obj.cause.statusCode}` : '',
  ].filter(Boolean);
  return parts.join(' | ');
}

export function isDailyQuotaError(err: unknown): boolean {
  const details = extractErrorDetails(err).toLowerCase();
  return details.includes('per day') || /retry in \d+h/i.test(details);
}

export function isQuotaOrRateLimitError(err: unknown): boolean {
  const details = extractErrorDetails(err).toLowerCase();
  return (
    details.includes('429') ||
    details.includes('too_many_requests') ||
    details.includes('resource_exhausted') ||
    details.includes('rate limit') ||
    details.includes('quota')
  );
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 2,
  baseDelayMs = 1000
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      if (isDailyQuotaError(err)) {
        throw err;
      }
      const details = extractErrorDetails(err);
      const isRetryable =
        details.includes('429') ||
        details.includes('500') ||
        details.includes('503') ||
        details.includes('RESOURCE_EXHAUSTED') ||
        details.includes('UNAVAILABLE') ||
        details.includes('ECONNRESET') ||
        details.includes('fetch failed');

      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 250);
      const delay = baseDelayMs * Math.pow(2, attempt) + jitter;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastError;
}

export interface TextInteractionOptions {
  input: Parameters<typeof ai.interactions.create>[0]['input'];
  system_instruction?: string;
  response_format?: Parameters<typeof ai.interactions.create>[0]['response_format'];
}

let hydrogenQuotaCooldownUntil = 0;
const modelCooldownUntil = new Map<string, number>();

export function isModelOnQuotaCooldown(model: string): boolean {
  return Date.now() < (modelCooldownUntil.get(model) ?? 0);
}

export function markModelQuotaCooldown(model: string, err: unknown): void {
  const durationMs = isDailyQuotaError(err) ? 10 * 60 * 1000 : 65 * 1000;
  modelCooldownUntil.set(model, Date.now() + durationMs);
}

export function isTransientUnavailableError(err: unknown): boolean {
  const details = extractErrorDetails(err).toLowerCase();
  return (
    details.includes('503') ||
    details.includes('service_unavailable') ||
    details.includes('unavailable') ||
    details.includes('high demand')
  );
}

export async function createTextInteractionWithFallback(
  opts: TextInteractionOptions
) {
  const tryLite = () =>
    withRetry(() =>
      ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: opts.input,
        system_instruction: opts.system_instruction,
        generation_config: { thinking_level: 'minimal' },
        response_format: opts.response_format,
        stream: false,
        store: false,
      })
    );

  if (Date.now() < hydrogenQuotaCooldownUntil) {
    return await tryLite();
  }

  try {
    return await ai.interactions.create(
      {
        model: 'gemini-4-hydrogen',
        input: opts.input,
        system_instruction: opts.system_instruction,
        generation_config: { thinking_level: 'low' },
        response_format: opts.response_format,
        stream: false,
        store: false,
      },
      { retries: { strategy: 'none' } }
    );
  } catch (err) {
    if (!isQuotaOrRateLimitError(err) && !isTransientUnavailableError(err)) {
      throw err;
    }
    if (isDailyQuotaError(err)) {
      hydrogenQuotaCooldownUntil = Date.now() + 10 * 60 * 1000;
    }
    // Seamless fallback to high-quota, low-latency gemini-3.5-flash-lite
    return await tryLite();
  }
}

export function formatGeminiError(err: unknown): string {
  const details = extractErrorDetails(err);
  if (
    details.includes('API_KEY_INVALID') ||
    details.includes('PERMISSION_DENIED') ||
    details.includes('403')
  ) {
    return 'Gemini API key is missing or invalid. Please check your key in Settings > Secrets.';
  }
  if (
    details.includes('RESOURCE_EXHAUSTED') ||
    details.includes('too_many_requests') ||
    details.includes('429')
  ) {
    return 'Gemini API rate limit or quota reached. Please wait a moment or check your billing/quota in Settings > Secrets.';
  }
  if (details.includes('NOT_FOUND') || details.includes('404')) {
    return 'Requested Gemini model endpoint was not found. Please verify model configuration.';
  }
  return (err instanceof Error ? err.message : details) || 'An unexpected error occurred while communicating with Gemini AI.';
}
