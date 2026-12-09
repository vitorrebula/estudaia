import { describe, it, expect } from 'vitest';
import { createLogger } from '../../src/logger.js';
import { loadConfig } from '../../src/config.js';

describe('logger (RF16, RNF08)', () => {
  it('grava JSON com data, nível e evento, e descarta campos de conteúdo', () => {
    const out = [];
    const log = createLogger({ log: (l) => out.push(l), error: (l) => out.push(l) });
    log.error('falha', { requestId: 'r1', texto: 'conteúdo do aluno', apiKey: 'segredo', codigo: 'X' });
    const parsed = JSON.parse(out[0]);
    expect(parsed).toMatchObject({ level: 'error', event: 'falha', requestId: 'r1', codigo: 'X' });
    expect(parsed.ts).toMatch(/^\d{4}-/);
    expect(out[0]).not.toContain('conteúdo do aluno');
    expect(out[0]).not.toContain('segredo');
  });
});

describe('loadConfig', () => {
  it('lê variáveis e aplica padrões', () => {
    const c = loadConfig({ GEMINI_API_KEY: 'k', ALLOWED_ORIGINS: 'https://a.app, https://b.app', RATE_LIMIT_MAX: 'abc' });
    expect(c.allowedOrigins).toEqual(['https://a.app', 'https://b.app']);
    expect(c.rateLimit.max).toBe(10);
    expect(c.geminiModel).toBe('gemini-3.6-flash');
  });
});
