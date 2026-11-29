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

const FALLBACK_MODELS = [
  process.env.GEMINI_MODEL || 'gemini-3.8-flash',
  'gemini-3.8-flash',
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-2.5-flash',
  'gemini-flash-latest',
];

/**
 * Low-level HTTPS request to Google Generative Language API
 */
async function callGeminiApi(
  model: string,
  apiKey: string,
  payload: any
): Promise<{ ok: boolean; statusCode: number; data?: any; error?: string }> {
  return new Promise((resolve) => {
    const postData = JSON.stringify(payload);

    const req = https.request(
      {
        hostname: 'generativelanguage.googleapis.com',
        port: 443,
        path: `/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
        },
        timeout: 25000,
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => {
          try {
            const json = JSON.parse(body);
            if (res.statusCode === 200) {
              resolve({ ok: true, statusCode: 200, data: json });
            } else {
              resolve({
                ok: false,
                statusCode: res.statusCode || 500,
                error: json.error?.message || `HTTP ${res.statusCode}`,
              });
            }
          } catch (e: any) {
            resolve({ ok: false, statusCode: res.statusCode || 500, error: e.message || 'Malformed JSON' });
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
 * Generate tutoring response using Gemini API with automatic model cascade failover
 */
export async function generateGeminiTutoringReply(options: GenerateOptions): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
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

  const payload: any = {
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

  // Deduplicate models to try
  const modelsToTry = Array.from(new Set(FALLBACK_MODELS));
  let lastError = 'No models available';

  for (const model of modelsToTry) {
    try {
      const res = await callGeminiApi(model, apiKey, payload);
      if (res.ok && res.data) {
        const text = res.data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          return text;
        }
      }

      console.warn(`[Gemini Service] Model ${model} returned error: ${res.error}. Trying fallback...`);
      lastError = res.error || `Model ${model} failed`;
    } catch (err: any) {
      console.warn(`[Gemini Service] Exception calling model ${model}:`, err.message);
      lastError = err.message;
    }
  }

  throw new Error(`All Gemini models failed. Last error: ${lastError}`);
}
