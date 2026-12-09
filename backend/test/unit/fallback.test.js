import { describe, it, expect, vi } from 'vitest';
import { createFallbackClient } from '../../src/ai/fallback.js';
import { createGeminiClient } from '../../src/ai/gemini.js';
import { Errors } from '../../src/errors.js';
import { silentLogger } from '../support/fixtures.js';

const ok = (model) => ({ model, generate: vi.fn(async () => ({ text: '{}', latencyMs: 1 })) });
const fail = (model, err) => ({ model, generate: vi.fn(async () => { throw err(); }) });
const quota = (sec) => () => Object.assign(Errors.aiQuota(), { retryAfterSec: sec });

describe('cadeia de modelos (RNF06, RNF07)', () => {
  it('usa o principal quando ele responde', async () => {
    const a = ok('a'); const b = ok('b');
    const r = await createFallbackClient([a, b]).generate('x');
    expect(r.model).toBe('a');
    expect(b.generate).not.toHaveBeenCalled();
  });

  it('cota diária esgotada no principal: usa o reserva e deixa o principal descansando', async () => {
    let t = 0;
    const a = fail('a', quota(24080)); const b = ok('b');
    const logger = silentLogger();
    const client = createFallbackClient([a, b], { logger, now: () => t });
    expect((await client.generate('x')).model).toBe('b');
    expect(logger.lines[0]).toMatchObject({ event: 'ia_troca_modelo', modelo: 'a', codigo: 'IA_LIMITE' });
    await client.generate('y');
    expect(a.generate).toHaveBeenCalledTimes(1); // não insiste no modelo esgotado
    t = 24081 * 1000;
    await client.generate('z');
    expect(a.generate).toHaveBeenCalledTimes(2); // volta a tentar depois do descanso
  });

  it('modelo inexistente (404) ou indisponível (503) passa para o próximo', async () => {
    const notFound = fail('velho', () => Object.assign(Errors.aiUnavailable('404'), { httpStatus: 404 }));
    const down = fail('caido', () => Object.assign(Errors.aiUnavailable('503'), { httpStatus: 503 }));
    expect((await createFallbackClient([notFound, down, ok('c')]).generate('x')).model).toBe('c');
  });

  it('timeout não troca de modelo (o tempo da função já foi gasto)', async () => {
    const b = ok('b');
    await expect(createFallbackClient([fail('a', Errors.aiTimeout), b]).generate('x')).rejects.toMatchObject({ code: 'IA_TEMPO_ESGOTADO' });
    expect(b.generate).not.toHaveBeenCalled();
  });

  it('todos esgotados: devolve o erro de cota (mensagem do plano gratuito)', async () => {
    const client = createFallbackClient([fail('a', quota(100)), fail('b', quota(100))]);
    await expect(client.generate('x')).rejects.toMatchObject({ code: 'IA_LIMITE', userMessage: expect.stringMatching(/plano gratuito/) });
    await expect(client.generate('x')).rejects.toMatchObject({ code: 'IA_LIMITE' }); // ainda tenta quando todos descansam
  });

  it('o cliente Gemini lê o retryDelay do erro 429 do Google', async () => {
    const body = { error: { code: 429, details: [{ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '24080s' }] } };
    const c = createGeminiClient({ apiKey: 'k', model: 'm', fetchImpl: async () => ({ status: 429, ok: false, json: async () => body }) });
    await expect(c.generate('x')).rejects.toMatchObject({ code: 'IA_LIMITE', retryAfterSec: 24080 });
  });
});
