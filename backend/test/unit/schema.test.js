import { describe, it, expect } from 'vitest';
import { parseModelOutput, shuffleQuestion, validateStudyMaterial } from '../../src/ai/schema.js';
import { validMaterial } from '../support/fixtures.js';

describe('parseModelOutput (CTI07)', () => {
  it('aceita JSON puro', () => {
    expect(parseModelOutput('{"a":1}')).toEqual({ a: 1 });
  });
  it('extrai JSON de bloco de código markdown', () => {
    expect(parseModelOutput('Aqui está:\n```json\n{"a":2}\n```\nPronto!')).toEqual({ a: 2 });
  });
  it('extrai JSON com texto antes e depois', () => {
    expect(parseModelOutput('Claro! {"a":3} Espero ter ajudado.')).toEqual({ a: 3 });
  });
  it.each(['', '   ', 'apenas texto livre', 'abre { mas não fecha', null])('rejeita %j', (raw) => {
    expect(() => parseModelOutput(raw)).toThrow();
  });
  it('rejeita JSON malformado', () => {
    expect(() => parseModelOutput('{"a": 1,,}')).toThrow();
  });
});

describe('validateStudyMaterial (RF13, RNF05)', () => {
  const noShuffle = { random: () => 0.999 };

  it('aceita material completo e válido', () => {
    const out = validateStudyMaterial(validMaterial(), noShuffle);
    expect(out.flashcards).toHaveLength(5);
    expect(out.quiz).toHaveLength(3);
  });
  it.each([
    ['sem quiz', (m) => delete m.quiz],
    ['sem resumo', (m) => delete m.resumo],
    ['sem flashcards', (m) => delete m.flashcards],
    ['resumo curto demais', (m) => (m.resumo = 'curto')],
    ['questão sem gabarito', (m) => delete m.quiz[0].indiceCorreto],
    ['gabarito fora das alternativas', (m) => (m.quiz[0].indiceCorreto = 4)],
    ['gabarito negativo', (m) => (m.quiz[0].indiceCorreto = -1)],
    ['gabarito como texto', (m) => (m.quiz[0].indiceCorreto = 'A')],
    ['3 alternativas', (m) => m.quiz[0].alternativas.pop()],
    ['alternativas repetidas', (m) => (m.quiz[0].alternativas = ['X', 'x', 'Y', 'Z'])],
    ['flashcard sem resposta', (m) => delete m.flashcards[0].resposta],
    ['flashcard com resposta vazia', (m) => (m.flashcards[0].resposta = '  ')],
    ['poucas questões', (m) => (m.quiz = m.quiz.slice(0, 2))],
    ['campo extra inesperado', (m) => (m.extra = 'x')],
    ['flashcards como string', (m) => (m.flashcards = 'lista')],
  ])('rejeita: %s (CTI06)', (_, mutate) => {
    const m = validMaterial();
    mutate(m);
    expect(() => validateStudyMaterial(m)).toThrow(/esquema inválido/);
  });
  it('rejeita algo que não é objeto', () => {
    expect(() => validateStudyMaterial(null)).toThrow();
    expect(() => validateStudyMaterial([])).toThrow();
  });
  it('remove flashcards duplicados', () => {
    const m = validMaterial();
    m.flashcards.push({ pergunta: 'Onde ocorre a fotossíntese?', resposta: 'Cloroplastos' });
    expect(validateStudyMaterial(m).flashcards).toHaveLength(5);
  });
  it('rejeita se, após remover duplicados, sobrarem poucos flashcards', () => {
    const card = { pergunta: 'Mesma?', resposta: 'Sim' };
    expect(() => validateStudyMaterial(validMaterial({ flashcards: [card, card, card, card] }))).toThrow();
  });
  it('preenche explicação ausente com string vazia', () => {
    const m = validMaterial();
    delete m.quiz[0].explicacao;
    expect(validateStudyMaterial(m, noShuffle).quiz[0].explicacao).toBe('');
  });
});

describe('shuffleQuestion', () => {
  it('mantém a alternativa correta apontada pelo novo índice', () => {
    const q = validMaterial().quiz[1];
    for (let s = 0; s < 20; s++) {
      let seed = s / 20;
      const rnd = () => ((seed = (seed * 9301 + 0.49297) % 1), seed);
      const out = shuffleQuestion(q, rnd);
      expect(out.alternativas[out.indiceCorreto]).toBe('Oxigênio');
      expect([...out.alternativas].sort()).toEqual([...q.alternativas].sort());
    }
  });
});
