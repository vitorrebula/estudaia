// Servidor só para testes ponta a ponta: backend real com um Gemini simulado.
// Palavras-chave no texto escolhem o cenário (falha da IA, cota, demora).
import { createApp } from '../../src/app.js';
import { loadConfig } from '../../src/config.js';
import { Errors } from '../../src/errors.js';
import { validMaterial } from './fixtures.js';

const ai = {
  model: 'fake-e2e',
  async generate(text) {
    if (text.includes('CENARIO_FALHA_IA')) throw Errors.aiUnavailable('simulado');
    if (text.includes('CENARIO_COTA')) throw Errors.aiQuota();
    if (text.includes('CENARIO_TIMEOUT')) throw Errors.aiTimeout();
    await new Promise((r) => setTimeout(r, 400));
    return { text: JSON.stringify(validMaterial()), usage: { totalTokens: 1 }, latencyMs: 400 };
  },
};

const config = loadConfig({ ...process.env, ALLOWED_ORIGINS: 'http://localhost:4173', RATE_LIMIT_MAX: process.env.RATE_LIMIT_MAX || '1000' });
createApp({ config, aiClient: ai }).listen(3001, () => console.log('e2e backend em :3001'));
