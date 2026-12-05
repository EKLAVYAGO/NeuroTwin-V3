import { GoogleGenerativeAI } from '@google/generative-ai';

export type AIProvider = 'groq' | 'gemini';

export interface ConversationTurn {
  role: 'user' | 'model' | 'recruiter' | 'twin' | string;
  content: string;
}

export interface GenerateAIOptions {
  systemPrompt: string;
  userPrompt: string;
  conversationHistory?: ConversationTurn[];
  expectJson?: boolean;
  jsonType?: 'object' | 'array';
  temperature?: number;
  maxTokens?: number;
}

export interface GenerateAIResult<T = unknown> {
  ok: boolean;
  data: T | null;
  rawText: string;
  provider: AIProvider | null;
  fallbackUsed: boolean;
  error?: string;
}

const DEFAULT_TIMEOUT_MS = 15_000;
const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite';
const GEMINI_FALLBACK_MODELS = [
  'gemini-2.5-flash-lite',
  'gemini-3.1-flash-lite-preview',
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview',
];

/**
 * Process-wide FIFO async rate-limiting queue to prevent concurrent 429 bursts.
 */
class ApiQueue {
  private queue: Array<{
    fn: () => Promise<unknown>;
    resolve: (value: unknown) => void;
    reject: (reason?: unknown) => void;
  }> = [];
  private active = false;
  private lastRunAt = 0;
  private readonly minIntervalMs: number;

  constructor(minIntervalMs = 250) {
    this.minIntervalMs = minIntervalMs;
  }

  enqueue<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.queue.push({
        fn,
        resolve: resolve as (value: unknown) => void,
        reject,
      });
      void this.drain();
    });
  }

  private async drain(): Promise<void> {
    if (this.active) return;
    this.active = true;

    try {
      while (this.queue.length > 0) {
        const job = this.queue.shift();
        if (!job) continue;

        const elapsed = Date.now() - this.lastRunAt;
        if (this.lastRunAt > 0 && elapsed < this.minIntervalMs) {
          await new Promise((r) => setTimeout(r, this.minIntervalMs - elapsed));
        }

        try {
          const result = await job.fn();
          this.lastRunAt = Date.now();
          job.resolve(result);
        } catch (err) {
          this.lastRunAt = Date.now();
          job.reject(err);
        }
      }
    } finally {
      this.active = false;
    }
  }
}

const globalForQueue = globalThis as unknown as {
  __neurotwinApiQueue?: ApiQueue;
};
export const apiQueue =
  globalForQueue.__neurotwinApiQueue ??
  (globalForQueue.__neurotwinApiQueue = new ApiQueue(250));

/**
 * Strips markdown code fences and extracts a valid JSON object or array
 * even when wrapped in minor conversational text or trailing commas.
 */
export function safeParseJSON<T = unknown>(raw: string): T | null {
  if (!raw || typeof raw !== 'string') return null;

  const stripFences = (text: string): string =>
    text
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

  const tryParse = (candidate: string): T | null => {
    try {
      return JSON.parse(candidate) as T;
    } catch {
      // Attempt minor trailing-comma cleanup before giving up
      try {
        const noTrailingCommas = candidate.replace(/,\s*([}\]])/g, '$1');
        return JSON.parse(noTrailingCommas) as T;
      } catch {
        return null;
      }
    }
  };

  const cleaned = stripFences(raw);
  const direct = tryParse(cleaned);
  if (direct !== null) return direct;

  // Locate first balanced JSON object or array if preamble/postamble exists
  const objStart = cleaned.indexOf('{');
  const arrStart = cleaned.indexOf('[');
  let start = -1;
  let openChar = '{';
  let closeChar = '}';

  if (arrStart !== -1 && (objStart === -1 || arrStart < objStart)) {
    start = arrStart;
    openChar = '[';
    closeChar = ']';
  } else if (objStart !== -1) {
    start = objStart;
    openChar = '{';
    closeChar = '}';
  }

  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === openChar) {
      depth++;
    } else if (ch === closeChar) {
      depth--;
      if (depth === 0) {
        return tryParse(cleaned.slice(start, i + 1));
      }
    }
  }

  return null;
}

function getProviderOrder(): [AIProvider, AIProvider] {
  const configured = (process.env.PRIMARY_AI_PROVIDER || 'groq')
    .trim()
    .toLowerCase();
  if (configured === 'gemini') {
    return ['gemini', 'groq'];
  }
  return ['groq', 'gemini'];
}

function normalizeRoleForGroq(role: string): 'user' | 'assistant' {
  return role === 'twin' || role === 'model' || role === 'assistant'
    ? 'assistant'
    : 'user';
}

function normalizeRoleForGemini(role: string): 'user' | 'model' {
  return role === 'twin' || role === 'model' || role === 'assistant'
    ? 'model'
    : 'user';
}

async function callGroq(options: GenerateAIOptions): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured');
  }

  const messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string;
  }> = [
    { role: 'system', content: options.systemPrompt },
    ...(options.conversationHistory || []).map((msg) => ({
      role: normalizeRoleForGroq(msg.role),
      content: msg.content,
    })),
    { role: 'user', content: options.userPrompt },
  ];

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const body: Record<string, unknown> = {
      model: GROQ_MODEL,
      messages,
      temperature: options.temperature ?? 0.2,
      max_tokens: options.maxTokens ?? 1024,
    };

    // Groq json_object mode rejects top-level arrays; enable only for JSON objects
    if (options.expectJson && options.jsonType !== 'array') {
      body.response_format = { type: 'json_object' };
    }

    const res = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Groq HTTP ${res.status}: ${errBody.slice(0, 200)}`);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content?.trim();
    if (!content) {
      throw new Error('Groq returned an empty response');
    }
    return content;
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      throw new Error(`Groq request timed out after ${DEFAULT_TIMEOUT_MS}ms`);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function callGemini(options: GenerateAIOptions): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const candidateModels = Array.from(
    new Set([GEMINI_MODEL, ...GEMINI_FALLBACK_MODELS])
  );

  const history = (options.conversationHistory || []).map((msg) => ({
    role: normalizeRoleForGemini(msg.role),
    parts: [{ text: msg.content }],
  }));

  const generationConfig: {
    temperature: number;
    maxOutputTokens: number;
    responseMimeType?: string;
  } = {
    temperature: options.temperature ?? 0.2,
    maxOutputTokens: Math.max(options.maxTokens ?? 1024, 2048),
  };

  if (options.expectJson) {
    generationConfig.responseMimeType = 'application/json';
  }

  let lastErr: unknown;
  for (const modelName of candidateModels) {
    const model = genAI.getGenerativeModel({
      model: modelName,
      systemInstruction: options.systemPrompt,
    });

    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(
        () =>
          reject(
            new Error(`Gemini request timed out after ${DEFAULT_TIMEOUT_MS}ms`)
          ),
        DEFAULT_TIMEOUT_MS
      );
    });

    try {
      const result = await Promise.race([
        model.generateContent({
          contents: [
            ...history,
            { role: 'user', parts: [{ text: options.userPrompt }] },
          ],
          generationConfig,
        }),
        timeoutPromise,
      ]);

      const text = result.response.text().trim();
      if (!text) {
        throw new Error('Gemini returned an empty response');
      }
      return text;
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const lower = msg.toLowerCase();
      const isRetryableModelErr =
        lower.includes('404') ||
        lower.includes('429') ||
        lower.includes('503') ||
        lower.includes('quota') ||
        lower.includes('rate') ||
        lower.includes('not found');
      if (!isRetryableModelErr) {
        throw err;
      }
      console.warn(
        `[aiClient] Gemini model ${modelName} unavailable (${msg.slice(0, 80)}), trying next model`
      );
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

async function executeProvider<T>(
  provider: AIProvider,
  options: GenerateAIOptions
): Promise<{ parsed: T | string; rawText: string }> {
  const rawText =
    provider === 'groq' ? await callGroq(options) : await callGemini(options);

  if (!options.expectJson) {
    return { parsed: rawText, rawText };
  }

  const parsed = safeParseJSON<T>(rawText);
  if (parsed === null) {
    throw new Error(`${provider} returned malformed JSON`);
  }

  if (options.jsonType === 'array' && !Array.isArray(parsed)) {
    throw new Error(`${provider} returned JSON that is not an array`);
  }
  if (
    options.jsonType !== 'array' &&
    (typeof parsed !== 'object' || Array.isArray(parsed))
  ) {
    throw new Error(`${provider} returned JSON that is not an object`);
  }

  return { parsed, rawText };
}

/**
 * Unified, queue-throttled, dual-provider AI client with automatic primary -> fallback routing.
 * Never throws; returns a structured result object when both engines fail.
 */
export async function generateAIResponse<T = unknown>(
  options: GenerateAIOptions
): Promise<GenerateAIResult<T>> {
  return apiQueue.enqueue(async () => {
    const [primary, secondary] = getProviderOrder();
    const errors: string[] = [];

    try {
      const { parsed, rawText } = await executeProvider<T>(primary, options);
      return {
        ok: true,
        data: parsed as T,
        rawText,
        provider: primary,
        fallbackUsed: false,
      };
    } catch (primaryErr) {
      const msg =
        primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
      errors.push(`${primary}: ${msg}`);
      console.warn(
        `[aiClient] Primary provider (${primary}) failed, failing over to ${secondary}:`,
        msg
      );
    }

    try {
      const { parsed, rawText } = await executeProvider<T>(secondary, options);
      return {
        ok: true,
        data: parsed as T,
        rawText,
        provider: secondary,
        fallbackUsed: true,
      };
    } catch (secondaryErr) {
      const msg =
        secondaryErr instanceof Error
          ? secondaryErr.message
          : String(secondaryErr);
      errors.push(`${secondary}: ${msg}`);
      console.error(
        `[aiClient] Fallback provider (${secondary}) also failed:`,
        msg
      );
    }

    return {
      ok: false,
      data: null,
      rawText: '',
      provider: null,
      fallbackUsed: true,
      error: errors.join(' | '),
    };
  });
}
