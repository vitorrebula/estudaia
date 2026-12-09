import { describe, it, expect } from 'vitest';
import { generateLocal, splitSentences } from '../../src/local/generator.js';
import { studySchema } from '../../src/ai/schema.js';
import { TEXTOS } from '../../../eval/dataset/textos.mjs';
import { SAMPLE_TEXT } from '../support/fixtures.js';

const fixed = { random: () => 0.999 };
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

describe('gerador sem IA', () => {
  it('divide frases, inclusive em listas e tópicos', () => {
    const s = splitSentences('Primeira frase com várias palavras aqui. Segunda frase com mais palavras ainda.\n- Item de lista com cinco palavras ou mais\n1. Outro item numerado com palavras suficientes');
    expect(s).toHaveLength(4);
    expect(s[2]).toBe('Item de lista com cinco palavras ou mais');
  });

  it('é determinístico com a mesma semente', () => {
    expect(generateLocal(SAMPLE_TEXT, fixed)).toEqual(generateLocal(SAMPLE_TEXT, fixed));
  });

  it.each(TEXTOS.map((t) => [t.id, t]))('%s: gera material válido no mesmo esquema da IA', (_, t) => {
    const out = generateLocal(t.texto);
    expect(studySchema.safeParse({ ...out }).success).toBe(true);
  });

  it('resumo é extrativo: toda frase do resumo existe no texto original', () => {
    const t = TEXTOS.find((x) => x.id === 'hum-01').texto;
    for (const frase of splitSentences(generateLocal(t).resumo)) expect(t).toContain(frase);
  });

  it('flashcards de lacuna: a resposta é exatamente o termo omitido da frase original', () => {
    const t = TEXTOS.find((x) => x.id === 'tec-01').texto;
    const cards = generateLocal(t).flashcards.filter((c) => c.pergunta.startsWith('Complete:'));
    expect(cards.length).toBeGreaterThan(0);
    for (const c of cards) {
      const restored = c.pergunta.replace('Complete: ', '').replace('_____', c.resposta).replace(/…$/, '');
      expect(t.replace(/\s+/g, ' ')).toContain(restored.replace(/\s+/g, ' '));
    }
  });

  it('quiz: gabarito é o termo omitido, alternativas distintas e nenhuma é stopword', () => {
    const t = TEXTOS.find((x) => x.id === 'exatas-03').texto;
    for (const q of generateLocal(t).quiz) {
      const frase = q.pergunta.match(/“(.*)”/)[1].replace(/…$/, '');
      expect(t.replace(/\s+/g, ' ')).toContain(frase.replace('_____', q.alternativas[q.indiceCorreto]));
      expect(new Set(q.alternativas.map(fold)).size).toBe(4);
      for (const a of q.alternativas) expect(['nao', 'que', 'para', 'com', 'uma']).not.toContain(fold(a));
    }
  });

  it('distratores numéricos para lacunas com números ou anos', () => {
    const t = 'A Independência foi proclamada em 1822 por Dom Pedro. A família real chegou ao Brasil em 1808 fugindo de Napoleão. O Brasil foi elevado a Reino Unido em 1815 pelo rei. Portugal reconheceu a independência em 1825 após negociação. Houve guerras na Bahia e no Maranhão depois disso.';
    const anos = generateLocal(t).quiz.filter((q) => /^\d{4}$/.test(q.alternativas[q.indiceCorreto]));
    expect(anos.length).toBeGreaterThan(0);
    for (const q of anos) expect(q.alternativas.every((a) => /^\d+$/.test(a))).toBe(true);
  });

  it('detecta definições "X é Y"', () => {
    const t = TEXTOS.find((x) => x.id === 'bio-01').texto;
    expect(generateLocal(t).flashcards.some((c) => /^O que é /.test(c.pergunta))).toBe(true);
  });

  it('texto sem frases suficientes é recusado', () => {
    expect(() => generateLocal('palavra '.repeat(40))).toThrow(expect.objectContaining({ code: 'LOCAL_INSUFICIENTE' }));
  });

  it('gera em poucos milissegundos mesmo no texto próximo do limite', () => {
    const t = TEXTOS.find((x) => x.id === 'longo-limite').texto;
    const t0 = performance.now();
    generateLocal(t);
    expect(performance.now() - t0).toBeLessThan(500);
  });
});
