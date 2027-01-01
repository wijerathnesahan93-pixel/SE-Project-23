import https from 'node:https';

interface GeminiMessage {
  role: 'user' | 'model';
  parts: Array<{ text: string }>;
}

interface GenerateOptions {
  systemInstruction?: string;
  history?: Array<{ role: 'student' | 'assistant'; content: string }>;
  prompt: string;
  model?: string;
}

export interface GeminiResponsePart {
  text?: string;
}

export interface GeminiResponseData {
  candidates?: Array<{
    content?: {
      parts?: GeminiResponsePart[];
    };
  }>;
  error?: { message?: string };
}

export interface GeminiPayload {
  contents: GeminiMessage[];
  generationConfig?: {
    temperature?: number;
    topK?: number;
    topP?: number;
    maxOutputTokens?: number;
  };
  systemInstruction?: { parts: Array<{ text: string }> };
}

export type GeminiApiCaller = (
  model: string,
  apiKey: string,
  payload: GeminiPayload,
  timeoutMs?: number
) => Promise<{ ok: boolean; statusCode: number; data?: GeminiResponseData; error?: string }>;

const DEFAULT_FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.5-flash',
  'gemini-3.8-flash',
  'gemini-flash-latest',
];

const PER_MODEL_TIMEOUT_MS = 8000;
const TOTAL_CASCADE_BUDGET_MS = 22000;
const TRANSIENT_COOLDOWN_MS = 3 * 60 * 1000; // 3 minutes for 503/429/timeouts
const UNAVAILABLE_COOLDOWN_MS = 60 * 60 * 1000; // 1 hour for 404/model retired

const modelCooldownUntil = new Map<string, number>();

export function resetGeminiModelCooldowns(): void {
  modelCooldownUntil.clear();
}

export function getCandidateGeminiModels(preferredModel?: string, now = Date.now()): string[] {
  const configured = preferredModel || process.env.GEMINI_MODEL?.trim();
  const envFallbacks = (process.env.GEMINI_FALLBACK_MODELS || '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  const fallbackPool = envFallbacks.length > 0 ? envFallbacks : DEFAULT_FALLBACK_MODELS;
  const base = Array.from(
    new Set([configured, ...fallbackPool].filter((m): m is string => Boolean(m)))
  );
  const healthy: string[] = [];
  const coolingDown: string[] = [];

  for (const model of base) {
    const until = modelCooldownUntil.get(model) || 0;
    if (until > now) {
      coolingDown.push(model);
    } else {
      healthy.push(model);
    }
  }

  return [...healthy, ...coolingDown];
}

/**
 * Low-level HTTPS request to Google Generative Language API
 */
export async function callGeminiApi(
  model: string,
  apiKey: string,
  payload: GeminiPayload,
  timeoutMs = PER_MODEL_TIMEOUT_MS
): Promise<{ ok: boolean; statusCode: number; data?: GeminiResponseData; error?: string }> {
  return new Promise((resolve) => {
    const postData = JSON.stringify(payload);

    const req = https.request(
      {
        hostname: 'generativelanguage.googleapis.com',
        port: 443,
        path: `/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
          'x-goog-api-key': apiKey,
        },
        timeout: timeoutMs,
      },
      (res) => {
        res.setEncoding('utf8');
        let body = '';
        let abortedSize = false;
        const MAX_GEMINI_RESPONSE_BYTES = 2 * 1024 * 1024;
        res.on('data', (chunk: string) => {
          if (abortedSize) return;
          body += chunk;
          if (Buffer.byteLength(body, 'utf8') > MAX_GEMINI_RESPONSE_BYTES) {
            abortedSize = true;
            req.destroy();
            resolve({ ok: false, statusCode: 502, error: 'Gemini response exceeded maximum allowed size' });
          }
        });
        res.on('end', () => {
          try {
            const json = JSON.parse(body) as GeminiResponseData;
            if (res.statusCode === 200) {
              resolve({ ok: true, statusCode: 200, data: json });
            } else {
              resolve({
                ok: false,
                statusCode: res.statusCode || 500,
                error: json.error?.message || `HTTP ${res.statusCode}`,
              });
            }
          } catch (e: unknown) {
            resolve({
              ok: false,
              statusCode: res.statusCode || 500,
              error: e instanceof Error ? e.message : 'Malformed JSON',
            });
          }
        });
      }
    );

    req.on('error', (err) => {
      resolve({ ok: false, statusCode: 500, error: err.message });
    });

    req.on('timeout', () => {
      req.destroy();
      resolve({ ok: false, statusCode: 408, error: 'Gemini API Request Timeout' });
    });

    req.write(postData);
    req.end();
  });
}

/**
 * Generate tutoring response using Gemini API with bounded timeouts, cooldown tracking, and failover
 */
export async function generateGeminiTutoringReply(
  options: GenerateOptions,
  apiCaller: GeminiApiCaller = callGeminiApi
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in backend environment.');
  }

  // Format message history
  const contents: GeminiMessage[] = [];

  if (options.history && options.history.length > 0) {
    for (const h of options.history) {
      contents.push({
        role: h.role === 'student' ? 'user' : 'model',
        parts: [{ text: h.content }],
      });
    }
  }

  // Add current user prompt
  contents.push({
    role: 'user',
    parts: [{ text: options.prompt }],
  });

  const payload: GeminiPayload = {
    contents,
    generationConfig: {
      temperature: 0.6,
      topK: 40,
      topP: 0.95,
      maxOutputTokens: 2048,
    },
  };

  // Add system instruction if provided
  if (options.systemInstruction) {
    payload.systemInstruction = {
      parts: [{ text: options.systemInstruction }],
    };
  }

  const startedAt = Date.now();
  const modelsToTry = getCandidateGeminiModels(options.model, startedAt);
  let lastError = 'No models available';

  for (const model of modelsToTry) {
    const elapsedMs = Date.now() - startedAt;
    const remainingMs = TOTAL_CASCADE_BUDGET_MS - elapsedMs;
    if (remainingMs < 1500) {
      break;
    }

    const attemptTimeoutMs = Math.min(PER_MODEL_TIMEOUT_MS, remainingMs);
    try {
      const res = await apiCaller(model, apiKey, payload, attemptTimeoutMs);
      if (res.ok && res.data) {
        const parts = res.data.candidates?.[0]?.content?.parts;
        const text = Array.isArray(parts)
          ? parts.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('')
          : '';
        if (text.trim()) {
          modelCooldownUntil.delete(model);
          return text;
        }
      }

      const cooldownMs =
        res.statusCode === 404
          ? UNAVAILABLE_COOLDOWN_MS
          : TRANSIENT_COOLDOWN_MS;
      if (res.statusCode !== 400) {
        modelCooldownUntil.set(model, Date.now() + cooldownMs);
      }

      console.warn(`[Gemini Service] Model ${model} returned error: ${res.error}. Trying fallback...`);
      lastError = res.error || `Model ${model} failed`;
    } catch (err: unknown) {
      modelCooldownUntil.set(model, Date.now() + TRANSIENT_COOLDOWN_MS);
      const errMsg = err instanceof Error ? err.message : String(err);
      console.warn(`[Gemini Service] Exception calling model ${model}:`, errMsg);
      lastError = errMsg;
    }
  }

  throw new Error(`All Gemini models failed. Last error: ${lastError}`);
}
