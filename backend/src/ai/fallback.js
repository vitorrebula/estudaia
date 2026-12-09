import { Errors } from '../errors.js';

// Cadeia de modelos: no plano gratuito cada modelo tem a própria cota diária (ex.: 20 requisições/dia).
// Se um modelo estourar a cota, estiver indisponível ou não existir, a mesma requisição passa para o próximo.
// Modelos esgotados ficam "em descanso" pelo tempo indicado pelo Google, para não desperdiçar tempo
// tentando de novo a cada requisição. Timeout não troca de modelo: o tempo da função serverless já foi gasto.
export function createFallbackClient(clients, { logger, now = () => Date.now(), defaultCooldownSec = 60 } = {}) {
  const restingUntil = new Map();

  return {
    model: clients.map((c) => c.model).join(' → '),
    async generate(text) {
      let lastError;
      const available = clients.filter((c) => (restingUntil.get(c.model) || 0) <= now());
      const order = available.length ? available : clients; // se todos descansam, tenta mesmo assim
      for (const client of order) {
        try {
          const result = await client.generate(text);
          return { ...result, model: client.model };
        } catch (err) {
          lastError = err;
          const switchable = err.code === 'IA_LIMITE' || err.code === 'IA_INDISPONIVEL' || err.code === 'IA_RESPOSTA_INVALIDA';
          if (!switchable) throw err;
          if (err.code === 'IA_LIMITE' || err.httpStatus === 404) {
            const sec = err.httpStatus === 404 ? 3600 : err.retryAfterSec || defaultCooldownSec;
            restingUntil.set(client.model, now() + sec * 1000);
          }
          logger?.warn('ia_troca_modelo', { modelo: client.model, codigo: err.code, descansoSeg: err.retryAfterSec ?? null });
        }
      }
      throw lastError || Errors.aiUnavailable('nenhum modelo disponível');
    },
  };
}
