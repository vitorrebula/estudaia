import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { loadConfig, LIMITS } from '../../src/config.js';
import { Errors } from '../../src/errors.js';
import { fakeAi, makeImageOnlyPdf, makeTextPdf, silentLogger, validMaterial, SAMPLE_TEXT } from '../support/fixtures.js';

const ORIGIN = 'https://estudaia.vercel.app';
const SECRET = 'AIzaSy-SEGREDO-DE-TESTE-000';

function setup(responses = [validMaterial()], env = {}) {
  const ai = fakeAi(...responses);
  const logger = silentLogger();
  const config = loadConfig({ GEMINI_API_KEY: SECRET, ALLOWED_ORIGINS: ORIGIN, RATE_LIMIT_MAX: '50', LOCAL_FALLBACK: '0', ...env });
  const app = createApp({ config, aiClient: ai, logger });
  const post = (body) => request(app).post('/api/gerar').set('Origin', ORIGIN).send(body);
  return { app, ai, logger, post };
}

const expectFriendlyError = (res, status, code) => {
  expect(res.status).toBe(status);
  expect(res.body.erro.codigo).toBe(code);
  expect(res.body.erro.mensagem).toMatch(/\w{4,}/);
  expect(res.body.erro.requestId).toBe(res.headers['x-request-id']);
  const raw = JSON.stringify(res.body) + JSON.stringify(res.headers);
  expect(raw).not.toContain(SECRET);
  expect(raw).not.toMatch(/at \w+ \(|node_modules|\/src\/|Error:/); // sem stack trace / caminhos
};

describe('Endpoint /api/gerar com Gemini simulado', () => {
  it('CTI04: resposta válida do modelo é repassada com resumo, flashcards e quiz', async () => {
    const { post } = setup();
    const res = await post({ texto: SAMPLE_TEXT });
    expect(res.status).toBe(200);
    expect(res.body.resumo).toBe(validMaterial().resumo);
    expect(res.body.flashcards).toEqual(validMaterial().flashcards);
    expect(res.body.quiz).toHaveLength(3);
    // alternativas são embaralhadas, mas o gabarito continua apontando a resposta certa
    expect(res.body.quiz[0].alternativas[res.body.quiz[0].indiceCorreto]).toBe('Cloroplasto');
    expect(res.body.meta.requestId).toBeTruthy();
  });

  it('CTI05: JSON malformado/texto livre não chega ao front-end', async () => {
    const { post, ai } = setup(['Desculpe, não consigo.', '{"resumo": "x",']);
    const res = await post({ texto: SAMPLE_TEXT });
    expectFriendlyError(res, 502, 'IA_RESPOSTA_INVALIDA');
    expect(res.body.resumo).toBeUndefined();
    expect(ai.calls).toHaveLength(2); // tentou de novo uma vez
  });

  it('CTI05b: nova tentativa recupera de uma resposta inválida', async () => {
    const { post } = setup(['lixo', validMaterial()]);
    expect((await post({ texto: SAMPLE_TEXT })).status).toBe(200);
  });

  it.each([
    ['sem quiz', { ...validMaterial(), quiz: undefined }],
    ['questão sem gabarito', validMaterial({ quiz: validMaterial().quiz.map(({ indiceCorreto, ...q }) => q) })],
    ['gabarito fora das alternativas', validMaterial({ quiz: validMaterial().quiz.map((q) => ({ ...q, indiceCorreto: 7 })) })],
  ])('CTI06: %s é tratado como falha da IA', async (_, bad) => {
    const { post } = setup([bad]);
    expectFriendlyError(await post({ texto: SAMPLE_TEXT }), 502, 'IA_RESPOSTA_INVALIDA');
  });

  it('CTI07: JSON dentro de bloco de código é extraído com segurança', async () => {
    const { post } = setup(['Aqui está:\n```json\n' + JSON.stringify(validMaterial()) + '\n```']);
    const res = await post({ texto: SAMPLE_TEXT });
    expect(res.status).toBe(200);
    expect(res.body.flashcards).toHaveLength(5);
  });

  it('CTI08: cota excedida (429) vira mensagem para tentar mais tarde', async () => {
    const { post, app } = setup([Errors.aiQuota()]);
    const res = await post({ texto: SAMPLE_TEXT });
    expectFriendlyError(res, 503, 'IA_LIMITE');
    expect(res.body.erro.mensagem).toMatch(/tente novamente/i);
    expect(res.body.erro.mensagem).toMatch(/plano gratuito da API do Google Gemini/);
    expect((await request(app).get('/api/health')).status).toBe(200); // app continua no ar
  });

  it('CTI09: erro 500/503 do Gemini vira mensagem clara', async () => {
    const { post } = setup([Errors.aiUnavailable('HTTP 503 do Gemini: backend overloaded at /v1beta')]);
    const res = await post({ texto: SAMPLE_TEXT });
    expectFriendlyError(res, 502, 'IA_INDISPONIVEL');
    expect(JSON.stringify(res.body)).not.toContain('overloaded');
    expect(res.body.erro.mensagem).toMatch(/plano gratuito/);
  });

  it('CTI10: timeout da IA vira erro de tempo esgotado', async () => {
    const { post } = setup([Errors.aiTimeout()]);
    const res = await post({ texto: SAMPLE_TEXT });
    expectFriendlyError(res, 504, 'IA_TEMPO_ESGOTADO');
    expect(res.body.erro.mensagem).toMatch(/plano gratuito/);
  });

  it('CTI11: erro inesperado não expõe detalhes internos', async () => {
    const boom = new Error(`falhou em /home/app/src/x.js com chave ${SECRET}`);
    const { post, logger } = setup([() => { throw boom; }]);
    const res = await post({ texto: SAMPLE_TEXT });
    expectFriendlyError(res, 500, 'ERRO_INTERNO');
    expect(logger.lines.some((l) => l.level === 'error')).toBe(true);
  });

  it('CTI12: texto vazio é rejeitado sem chamar a IA', async () => {
    const { post, ai } = setup();
    expectFriendlyError(await post({ texto: '   ' }), 400, 'TEXTO_VAZIO');
    expectFriendlyError(await post({}), 400, 'TEXTO_VAZIO');
    expect(ai.calls).toHaveLength(0);
  });

  it('CTI13: texto acima do limite é rejeitado (413) sem chamar a IA', async () => {
    const { post, ai } = setup();
    expectFriendlyError(await post({ texto: 'x'.repeat(LIMITS.MAX_CHARS + 1) }), 413, 'TEXTO_LONGO');
    expectFriendlyError(await post({ texto: 'x'.repeat(300_000) }), 413, 'TEXTO_LONGO'); // corpo maior que o parser aceita
    expect(ai.calls).toHaveLength(0);
  });

  it('CTI14: tipo de campo errado ou corpo não-JSON é rejeitado', async () => {
    const { post, app, ai } = setup();
    expectFriendlyError(await post({ texto: 12345 }), 400, 'TIPO_INVALIDO');
    expectFriendlyError(await request(app).post('/api/gerar').set('Content-Type', 'text/plain').send('oi'), 400, 'TIPO_INVALIDO');
    expectFriendlyError(await request(app).post('/api/gerar').set('Content-Type', 'application/json').send('{quebrado'), 400, 'TIPO_INVALIDO');
    expect(ai.calls).toHaveLength(0);
  });

  it('CTI15: HTML/script e caracteres de controle são removidos antes do envio à IA', async () => {
    const { post, ai } = setup();
    const dirty = `<script>alert('x')</script>\u0000\u0007${SAMPLE_TEXT}<img src=x onerror=alert(1)>`;
    expect((await post({ texto: dirty })).status).toBe(200);
    expect(ai.calls[0]).not.toMatch(/<script|<img|\u0000|\u0007/);
    expect(ai.calls[0]).toContain('fotossíntese');
  });

  it('CTI16: limite de requisições por IP devolve 429 e normaliza após a janela', async () => {
    const { post } = setup([validMaterial()], { RATE_LIMIT_MAX: '2', RATE_LIMIT_WINDOW_MS: '300' });
    expect((await post({ texto: SAMPLE_TEXT + ' 1' })).status).toBe(200);
    expect((await post({ texto: SAMPLE_TEXT + ' 2' })).status).toBe(200);
    const blocked = await post({ texto: SAMPLE_TEXT + ' 3' });
    expectFriendlyError(blocked, 429, 'LIMITE_REQUISICOES');
    expect(blocked.headers.ratelimit || blocked.headers['ratelimit-policy']).toBeTruthy();
    await new Promise((r) => setTimeout(r, 350));
    expect((await post({ texto: SAMPLE_TEXT + ' 4' })).status).toBe(200);
  });

  it('CTI17: origem permitida recebe cabeçalhos CORS corretos', async () => {
    const { app } = setup();
    const pre = await request(app).options('/api/gerar').set('Origin', ORIGIN).set('Access-Control-Request-Method', 'POST');
    expect(pre.status).toBe(204);
    expect(pre.headers['access-control-allow-origin']).toBe(ORIGIN);
  });

  it('CTI18: origem não permitida é bloqueada, sem wildcard', async () => {
    const { app, ai } = setup();
    const res = await request(app).post('/api/gerar').set('Origin', 'https://site-malicioso.com').send({ texto: SAMPLE_TEXT });
    expect(res.status).toBe(403);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
    expect(ai.calls).toHaveLength(0);
    const ok = await request(app).get('/api/health').set('Origin', ORIGIN);
    expect(ok.headers['access-control-allow-origin']).not.toBe('*');
  });

  it('CTI17b: requisição da mesma origem (front e API no mesmo domínio) é aceita', async () => {
    const { app } = setup();
    const res = await request(app).post('/api/gerar').set('Host', 'estudaia-x.vercel.app').set('Origin', 'https://estudaia-x.vercel.app').send({ texto: SAMPLE_TEXT });
    expect(res.status).toBe(200);
    const evil = await request(app).post('/api/gerar').set('Host', 'estudaia-x.vercel.app').set('Origin', 'https://estudaia-x.vercel.app.evil.com').send({ texto: SAMPLE_TEXT });
    expect(evil.status).toBe(403);
  });

  it('CTI19: conteúdo do usuário não aparece nos logs', async () => {
    const { post, logger } = setup(['inválido', '{}']);
    await post({ texto: SAMPLE_TEXT });
    expect(JSON.stringify(logger.lines)).not.toContain('cloroplastos');
  });

  it('CTI20: erros são registrados com data/tipo/requestId', async () => {
    const { post, logger } = setup([Errors.aiTimeout()]);
    const res = await post({ texto: SAMPLE_TEXT });
    const line = logger.lines.find((l) => l.event === 'erro_requisicao');
    expect(line).toMatchObject({ codigo: 'IA_TEMPO_ESGOTADO', requestId: res.body.erro.requestId, status: 504 });
  });

  it('CTI22: duas requisições idênticas simultâneas são tratadas de forma estável', async () => {
    const { post, ai } = setup([async () => { await new Promise((r) => setTimeout(r, 50)); return { text: JSON.stringify(validMaterial()) }; }]);
    const [a, b] = await Promise.all([post({ texto: SAMPLE_TEXT }), post({ texto: SAMPLE_TEXT })]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(ai.calls).toHaveLength(1);
  });

  it('rota de API inexistente devolve 404 tratado', async () => {
    const { app } = setup();
    expectFriendlyError(await request(app).get('/api/nada'), 404, 'NAO_ENCONTRADO');
  });
});

describe('Modo sem IA', () => {
  it('SEM-IA-01: modo escolhido pelo usuário não chama a IA e devolve material válido', async () => {
    const { post, ai } = setup();
    const res = await post({ texto: SAMPLE_TEXT, modo: 'local' });
    expect(res.status).toBe(200);
    expect(res.body.meta).toMatchObject({ origem: 'local', motivo: 'escolha' });
    expect(res.body.flashcards.length).toBeGreaterThanOrEqual(3);
    expect(res.body.quiz.length).toBeGreaterThanOrEqual(3);
    expect(ai.calls).toHaveLength(0);
  });

  it.each([
    ['cota esgotada', Errors.aiQuota(), 'IA_LIMITE'],
    ['IA indisponível', Errors.aiUnavailable('x'), 'IA_INDISPONIVEL'],
    ['timeout', Errors.aiTimeout(), 'IA_TEMPO_ESGOTADO'],
    ['formato inválido duas vezes', 'lixo', 'IA_RESPOSTA_INVALIDA'],
  ])('SEM-IA-02: %s → reserva automática no modo sem IA, com o motivo', async (_, failure, motivo) => {
    const { post } = setup([failure], { LOCAL_FALLBACK: '1' });
    const res = await post({ texto: SAMPLE_TEXT });
    expect(res.status).toBe(200);
    expect(res.body.meta).toMatchObject({ origem: 'local', motivo });
  });

  it('SEM-IA-03: texto sem frases suficientes no modo sem IA dá erro claro', async () => {
    const { post } = setup();
    expectFriendlyError(await post({ texto: 'palavra '.repeat(40), modo: 'local' }), 422, 'SEM_IA_INSUFICIENTE');
  });

  it('SEM-IA-04: modo sem IA tem limite próprio, separado da cota de IA', async () => {
    const { post } = setup([validMaterial()], { RATE_LIMIT_MAX: '1', RATE_LIMIT_WINDOW_MS: '60000' });
    expect((await post({ texto: SAMPLE_TEXT })).status).toBe(200); // gasta o limite de IA
    expect((await post({ texto: SAMPLE_TEXT + ' x' })).status).toBe(429);
    for (let i = 0; i < 6; i++) expect((await post({ texto: SAMPLE_TEXT, modo: 'local' })).status).toBe(200);
    expect((await post({ texto: SAMPLE_TEXT, modo: 'local' })).status).toBe(429);
  });

  it('SEM-IA-05: PDF no modo sem IA', async () => {
    const { app, ai } = setup();
    const res = await request(app).post('/api/gerar/pdf').set('Origin', ORIGIN).field('modo', 'local').attach('arquivo', await makeTextPdf(), { filename: 'a.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(200);
    expect(res.body.meta.origem).toBe('local');
    expect(ai.calls).toHaveLength(0);
  });
});

describe('Endpoint /api/gerar/pdf', () => {
  const postPdf = (app, buf, name = 'apostila.pdf', type = 'application/pdf') =>
    request(app).post('/api/gerar/pdf').set('Origin', ORIGIN).attach('arquivo', buf, { filename: name, contentType: type });

  it('CTI23: PDF com texto é extraído e processado pela IA', async () => {
    const { app, ai } = setup();
    const res = await postPdf(app, await makeTextPdf());
    expect(res.status).toBe(200);
    expect(ai.calls[0]).toMatch(/fotossintese/i);
  });

  it('CTI24: PDF digitalizado é rejeitado com aviso de OCR, sem chamar a IA', async () => {
    const { app, ai } = setup();
    const res = await postPdf(app, await makeImageOnlyPdf());
    expectFriendlyError(res, 422, 'PDF_SEM_TEXTO');
    expect(res.body.erro.mensagem).toMatch(/OCR/);
    expect(ai.calls).toHaveLength(0);
  });

  it('CTI14: arquivo que não é PDF, PDF corrompido e PDF grande demais', async () => {
    const { app, ai } = setup();
    expectFriendlyError(await postPdf(app, Buffer.from('conteúdo docx'), 'a.docx', 'application/vnd.openxmlformats'), 415, 'ARQUIVO_NAO_PDF');
    expectFriendlyError(await postPdf(app, Buffer.from('%PDF-1.4 quebrado'.repeat(10))), 400, 'PDF_CORROMPIDO');
    const big = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(LIMITS.MAX_PDF_BYTES + 10)]);
    expectFriendlyError(await postPdf(app, big), 413, 'PDF_GRANDE');
    expect(ai.calls).toHaveLength(0);
  });

  it('requisição sem arquivo é rejeitada', async () => {
    const { app } = setup();
    expectFriendlyError(await request(app).post('/api/gerar/pdf').set('Origin', ORIGIN).field('x', '1'), 400, 'TEXTO_VAZIO');
  });
});
