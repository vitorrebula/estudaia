import { describe, it, expect } from 'vitest';
import { createStudyService } from '../../src/services/studyService.js';
import { Errors } from '../../src/errors.js';
import { fakeAi, silentLogger, validMaterial, SAMPLE_TEXT } from '../support/fixtures.js';

describe('studyService', () => {
  it('nova tentativa automática quando o formato vem errado', async () => {
    const ai = fakeAi('texto livre sem json', validMaterial());
    const out = await createStudyService({ aiClient: ai, logger: silentLogger() }).generate(SAMPLE_TEXT);
    expect(ai.calls).toHaveLength(2);
    expect(out.quiz).toHaveLength(3);
  });
  it('desiste após 2 tentativas inválidas', async () => {
    const ai = fakeAi('{}', '{}');
    await expect(createStudyService({ aiClient: ai, logger: silentLogger() }).generate(SAMPLE_TEXT)).rejects.toMatchObject({ code: 'IA_RESPOSTA_INVALIDA' });
    expect(ai.calls).toHaveLength(2);
  });
  it('não repete a chamada em erro de cota (evita gastar mais)', async () => {
    const ai = fakeAi(Errors.aiQuota());
    await expect(createStudyService({ aiClient: ai, logger: silentLogger() }).generate(SAMPLE_TEXT)).rejects.toMatchObject({ code: 'IA_LIMITE' });
    expect(ai.calls).toHaveLength(1);
  });
  it('requisições idênticas simultâneas compartilham uma única chamada (CTI22)', async () => {
    let release;
    const gate = new Promise((r) => (release = r));
    const ai = fakeAi(async () => { await gate; return { text: JSON.stringify(validMaterial()) }; });
    const svc = createStudyService({ aiClient: ai, logger: silentLogger() });
    const a = svc.generate(SAMPLE_TEXT, { clientKey: 'ip1' });
    const b = svc.generate(SAMPLE_TEXT, { clientKey: 'ip1' });
    release();
    const [ra, rb] = await Promise.all([a, b]);
    expect(ai.calls).toHaveLength(1);
    expect(ra).toBe(rb);
    await svc.generate(SAMPLE_TEXT, { clientKey: 'ip1' }); // depois de concluir, nova chamada é feita
    expect(ai.calls).toHaveLength(2);
  });
});
