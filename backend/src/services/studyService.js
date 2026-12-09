import { createHash } from 'node:crypto';
import { AppError, Errors } from '../errors.js';
import { parseModelOutput, validateStudyMaterial } from '../ai/schema.js';

// Orquestra: chama a IA, extrai e valida o JSON; tenta de novo uma vez se o formato vier errado.
export function createStudyService({ aiClient, logger, maxAttempts = 2 }) {
  const inFlight = new Map();

  async function generateOnce(text, requestId) {
    let lastError;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const result = await aiClient.generate(text); // erros de rede/cota/timeout sobem direto
      try {
        const material = validateStudyMaterial(parseModelOutput(result.text));
        logger.info('ia_ok', {
          requestId,
          attempt,
          modelo: result.model,
          latencyMs: result.latencyMs,
          totalTokens: result.usage?.totalTokens,
          chars: text.length,
        });
        return material;
      } catch (err) {
        lastError = err;
        logger.warn('ia_formato_invalido', { requestId, attempt, motivo: err.message });
      }
    }
    throw Errors.aiBadResponse(lastError?.message);
  }

  return {
    // Requisições idênticas e simultâneas do mesmo cliente compartilham a mesma chamada à IA (CTI22),
    // evitando gasto duplicado de cota.
    async generate(text, { clientKey = 'anon', requestId } = {}) {
      const key = createHash('sha256').update(`${clientKey}\u0000${text}`).digest('hex');
      if (inFlight.has(key)) {
        logger.info('requisicao_duplicada_reaproveitada', { requestId });
        return inFlight.get(key);
      }
      const p = generateOnce(text, requestId).finally(() => inFlight.delete(key));
      inFlight.set(key, p);
      return p;
    },
  };
}

export { AppError };
