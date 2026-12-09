import { createHash } from 'node:crypto';
import { AppError, Errors } from '../errors.js';
import { parseModelOutput, validateStudyMaterial } from '../ai/schema.js';
import { generateLocal } from '../local/generator.js';

// Falhas da IA em que vale entregar o material do modo sem IA em vez de só mostrar erro (RNF06).
const LOCAL_FALLBACK = new Set(['IA_LIMITE', 'IA_INDISPONIVEL', 'IA_RESPOSTA_INVALIDA', 'IA_NAO_CONFIGURADA', 'IA_TEMPO_ESGOTADO']);

export function generateWithoutAi(text) {
  try {
    return generateLocal(text);
  } catch {
    throw Errors.localInsufficient();
  }
}

// Orquestra: chama a IA, extrai e valida o JSON; tenta de novo uma vez se o formato vier errado.
export function createStudyService({ aiClient, logger, maxAttempts = 2, localFallback = true }) {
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
        return { ...material, meta: { origem: 'ia', modelo: result.model || aiClient.model } };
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
    // Modo sem IA escolhido pelo usuário: algoritmo local, instantâneo e sem gastar cota.
    generateLocal(text) {
      return { ...generateWithoutAi(text), meta: { origem: 'local', motivo: 'escolha' } };
    },

    async generate(text, { clientKey = 'anon', requestId } = {}) {
      const key = createHash('sha256').update(`${clientKey}\u0000${text}`).digest('hex');
      if (inFlight.has(key)) {
        logger.info('requisicao_duplicada_reaproveitada', { requestId });
        return inFlight.get(key);
      }
      const p = generateOnce(text, requestId)
        .catch((err) => {
          if (!localFallback || !LOCAL_FALLBACK.has(err.code)) throw err;
          // A IA falhou: entrega o material do modo sem IA, avisando o motivo. Se nem ele der conta, mostra o erro original.
          let material;
          try {
            material = generateLocal(text);
          } catch {
            throw err;
          }
          logger.warn('ia_falhou_usando_modo_sem_ia', { requestId, codigo: err.code });
          return { ...material, meta: { origem: 'local', motivo: err.code } };
        })
        .finally(() => inFlight.delete(key));
      inFlight.set(key, p);
      return p;
    },
  };
}

export { AppError };
