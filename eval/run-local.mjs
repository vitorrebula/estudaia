// Linha de base sem IA: roda o gerador local sobre o mesmo dataset da avaliação do modelo.
// Não usa a API (sem custo de cota). Uso: node eval/run-local.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { TEXTOS, DATASET_VERSION } from './dataset/textos.mjs';
import { generateLocal } from '../backend/src/local/generator.js';
import { sanitizeText } from '../backend/src/validation/input.js';

const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const results = TEXTOS.map((t) => {
  const text = sanitizeText(t.texto);
  const t0 = performance.now();
  try {
    const m = generateLocal(text);
    const ms = performance.now() - t0;
    const r = norm(m.resumo);
    const cobertos = t.fatos.filter((f) => f.termos.every((x) => r.includes(norm(x)))).length;
    return { id: t.id, categoria: t.categoria, valido: true, cobertos, total: t.fatos.length, flashcards: m.flashcards.length, quiz: m.quiz.length, ms: Math.round(ms * 10) / 10, resumoChars: m.resumo.length };
  } catch (e) {
    return { id: t.id, categoria: t.categoria, valido: false, erro: e.message };
  }
});
const ok = results.filter((r) => r.valido);
const metricas = {
  validos: `${ok.length}/${results.length}`,
  coberturaMedia: Math.round((ok.reduce((s, r) => s + r.cobertos / r.total, 0) / ok.length) * 1000) / 10,
  tempoMedioMs: Math.round((ok.reduce((s, r) => s + r.ms, 0) / ok.length) * 10) / 10,
  tempoMaxMs: Math.max(...ok.map((r) => r.ms)),
};
mkdirSync('eval/results', { recursive: true });
writeFileSync('eval/results/linha-de-base-sem-ia.json', JSON.stringify({ dataset: DATASET_VERSION, data: new Date().toISOString(), metricas, resultados: results }, null, 2));
console.log(metricas);
for (const r of results) console.log(r.id.padEnd(20), r.valido ? `${r.cobertos}/${r.total} fatos  ${r.flashcards}f/${r.quiz}q  ${r.ms}ms` : `FALHOU ${r.erro}`);
