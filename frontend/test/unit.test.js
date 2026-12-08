import { describe, it, expect, vi, afterEach } from 'vitest';
import { computeScore } from '../src/lib/score.js';
import { validatePdfFile, validateTextInput } from '../src/lib/validation.js';
import { toMarkdown } from '../src/lib/markdown.js';
import { generateFromText, generateFromPdf } from '../src/lib/api.js';
import { LIMITS } from '../src/lib/limits.js';
import { RESULT } from './fixtures.js';

describe('computeScore (RF09)', () => {
  const quiz = RESULT.quiz;
  it('sem respostas', () => expect(computeScore(quiz, {})).toMatchObject({ correct: 0, answered: 0, finished: false }));
  it('mistura de acertos e erros', () => expect(computeScore(quiz, { 0: 1, 1: 3, 2: 1 })).toMatchObject({ correct: 2, answered: 3, finished: true, percent: 67 }));
  it('100% de acertos', () => expect(computeScore(quiz, { 0: 1, 1: 0, 2: 1 }).percent).toBe(100));
  it('0% de acertos', () => expect(computeScore(quiz, { 0: 0, 1: 1, 2: 0 })).toMatchObject({ correct: 0, percent: 0, finished: true }));
  it('quiz vazio', () => expect(computeScore([], {})).toMatchObject({ total: 0, percent: 0, finished: false }));
});

describe('validação no navegador (RF03)', () => {
  it('texto vazio ou só espaços', () => {
    expect(validateTextInput('')).toMatch(/Cole o texto/);
    expect(validateTextInput('   \n ')).toMatch(/Cole o texto/);
  });
  it('texto curto e longo', () => {
    expect(validateTextInput('abc')).toMatch(/curto demais/);
    expect(validateTextInput('a'.repeat(LIMITS.MAX_CHARS + 1))).toMatch(/limite é 20\.000/);
    expect(validateTextInput('a'.repeat(LIMITS.MIN_CHARS))).toBeNull();
  });
  it('arquivos', () => {
    expect(validatePdfFile(null)).toMatch(/Escolha/);
    expect(validatePdfFile({ name: 'a.docx', type: 'application/msword', size: 10 })).toMatch(/Apenas arquivos PDF/);
    expect(validatePdfFile({ name: 'a.jpg', type: 'image/jpeg', size: 10 })).toMatch(/Apenas arquivos PDF/);
    expect(validatePdfFile({ name: 'a.pdf', type: 'application/pdf', size: LIMITS.MAX_PDF_BYTES + 1 })).toMatch(/limite é 4 MB/);
    expect(validatePdfFile({ name: 'a.pdf', type: 'application/pdf', size: 0 })).toMatch(/vazio/);
    expect(validatePdfFile({ name: 'a.pdf', type: '', size: 100 })).toBeNull();
  });
});

describe('toMarkdown (RF18)', () => {
  it('contém resumo, todos os flashcards, questões e gabarito', () => {
    const md = toMarkdown(RESULT);
    expect(md).toContain('## Resumo');
    RESULT.flashcards.forEach((c) => expect(md).toContain(c.pergunta));
    expect(md).toContain('### 3. Fase escura?');
    expect(md).toMatch(/## Gabarito[\s\S]*1\. B\) Cloroplasto — Diz o texto\.[\s\S]*2\. A\) Oxigênio/);
  });
});

describe('api client (RF04, RF11)', () => {
  afterEach(() => vi.unstubAllGlobals());
  const stub = (impl) => vi.stubGlobal('fetch', vi.fn(impl));

  it('chama só o endpoint do backend (nunca o Gemini)', async () => {
    stub(async () => ({ ok: true, status: 200, json: async () => RESULT }));
    await generateFromText('x');
    expect(fetch.mock.calls[0][0]).toBe('/api/gerar');
    expect(fetch.mock.calls[0][0]).not.toMatch(/googleapis|generativelanguage/);
  });
  it('PDF vai como multipart para /api/gerar/pdf', async () => {
    stub(async () => ({ ok: true, status: 200, json: async () => RESULT }));
    await generateFromPdf(new File(['%PDF'], 'a.pdf', { type: 'application/pdf' }));
    expect(fetch.mock.calls[0][0]).toBe('/api/gerar/pdf');
    expect(fetch.mock.calls[0][1].body).toBeInstanceOf(FormData);
  });
  it('repassa a mensagem amigável do backend', async () => {
    stub(async () => ({ ok: false, status: 429, json: async () => ({ erro: { codigo: 'LIMITE_REQUISICOES', mensagem: 'Aguarde 10 minuto(s).', requestId: 'r' } }) }));
    await expect(generateFromText('x')).rejects.toMatchObject({ message: 'Aguarde 10 minuto(s).', code: 'LIMITE_REQUISICOES' });
  });
  it.each([502, 503, 504])('HTTP %i sem JSON (função estourou o tempo) explica o plano gratuito', async (status) => {
    stub(async () => ({ ok: false, status, json: async () => { throw new SyntaxError(); } }));
    await expect(generateFromText('x')).rejects.toThrow(/plano gratuito da API do Google Gemini/);
  });
  it('sem conexão', async () => {
    stub(async () => { throw new TypeError('Failed to fetch'); });
    await expect(generateFromText('x')).rejects.toMatchObject({ code: 'SEM_CONEXAO' });
  });
  it('tempo esgotado no navegador explica o plano gratuito', async () => {
    vi.useFakeTimers();
    stub((url, { signal }) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(Object.assign(new Error(), { name: 'AbortError' })))));
    const p = generateFromText('x');
    const assertion = expect(p).rejects.toMatchObject({ code: 'TEMPO_ESGOTADO', message: expect.stringMatching(/plano gratuito/) });
    await vi.advanceTimersByTimeAsync(71000);
    await assertion;
    vi.useRealTimers();
  });
  it('resposta 200 incompleta é tratada como erro', async () => {
    stub(async () => ({ ok: true, status: 200, json: async () => ({ resumo: 'x' }) }));
    await expect(generateFromText('x')).rejects.toMatchObject({ code: 'RESPOSTA_INCOMPLETA' });
  });
});
