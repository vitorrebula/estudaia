import { Errors } from '../errors.js';
import { SYSTEM_INSTRUCTION, buildUserPrompt } from './prompt.js';
import { geminiResponseSchema } from './schema.js';

const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

// Lê o tempo sugerido pelo Google para tentar de novo (ex.: "24080s" quando a cota diária acabou).
async function retryDelaySeconds(res) {
  try {
    const body = await res.json();
    const info = (body?.error?.details || []).find((d) => d.retryDelay);
    const n = Number.parseFloat(String(info?.retryDelay || '').replace('s', ''));
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

// Cliente mínimo da API REST do Gemini. A chave só é usada aqui, no servidor (RNF01, RF04).
export function createGeminiClient({ apiKey, model, timeoutMs = 45000, thinkingLevel = 'minimal', fetchImpl = fetch }) {
  return {
    model,
    async generate(text) {
      if (!apiKey) throw Errors.aiNotConfigured();
      const body = {
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents: [{ role: 'user', parts: [{ text: buildUserPrompt(text) }] }],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: 'application/json',
          responseSchema: geminiResponseSchema,
          // raciocínio mínimo: a tarefa é de extração/reescrita e o tempo precisa caber no limite da função serverless
          thinkingConfig: model.startsWith('gemini-2.5') ? { thinkingBudget: 0 } : { thinkingLevel: thinkingLevel },
        },
      };
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const started = Date.now();
      let res;
      try {
        res = await fetchImpl(`${BASE_URL}/${encodeURIComponent(model)}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
      } catch (err) {
        if (err?.name === 'AbortError') throw Errors.aiTimeout();
        throw Errors.aiUnavailable(`falha de rede: ${err?.message}`);
      } finally {
        clearTimeout(timer);
      }

      if (res.status === 429) {
        const err = Errors.aiQuota();
        err.retryAfterSec = await retryDelaySeconds(res);
        throw err;
      }
      if (!res.ok) {
        const err = Errors.aiUnavailable(`HTTP ${res.status} do Gemini (${model})`);
        err.httpStatus = res.status;
        throw err;
      }

      let payload;
      try {
        payload = await res.json();
      } catch {
        throw Errors.aiBadResponse('corpo da resposta do Gemini não é JSON');
      }
      const candidate = payload?.candidates?.[0];
      const out = (candidate?.content?.parts || []).map((p) => p.text || '').join('');
      if (!out) {
        const reason = payload?.promptFeedback?.blockReason || candidate?.finishReason || 'sem conteúdo';
        throw Errors.aiBadResponse(`resposta vazia do Gemini (${reason})`);
      }
      const u = payload.usageMetadata || {};
      return {
        text: out,
        usage: {
          promptTokens: u.promptTokenCount ?? null,
          outputTokens: u.candidatesTokenCount ?? null,
          totalTokens: u.totalTokenCount ?? null,
        },
        latencyMs: Date.now() - started,
        finishReason: candidate?.finishReason,
      };
    },
  };
}
