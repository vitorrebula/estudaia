// Modo sem IA: gera resumo, flashcards e quiz com um algoritmo determinístico próprio, sem chamar o Gemini.
// - Resumo extrativo: frases ranqueadas pela frequência dos termos relevantes (ideia do TF e do TextRank simplificado).
// - Flashcards: definições ("X é Y" → "O que é X?") e frases de lacuna com o termo-chave omitido.
// - Quiz: frase de lacuna + 3 distratores tirados de outros termos do próprio texto, do mesmo tipo (número, nome próprio, termo).
import { itemCounts } from '../ai/prompt.js';
import { validateStudyMaterial } from '../ai/schema.js';

function fold(s) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

const STOPWORDS = new Set(
  `a à às ao aos aquela aquelas aquele aqueles aquilo as até com como da das de dela dele deles demais depois do dos e é ela elas ele eles em entre era eram essa essas esse esses esta está estão estas este estes eu foi foram há isso isto já lhe lhes mais mas me mesmo meu minha muito muitos na nas não nem no nos nós num numa o os ou para pela pelas pelo pelos por qual quando que quem se sem ser seu seus si só sua suas são também te tem têm tendo ter teu tua um uma umas uns você vocês vos cada outro outra outros outras sobre sob onde porque pois então assim ainda apenas bem toda todo todas todos tanto tão seja sejam será serão sendo sido pode podem deve devem forma vez vezes parte partir geral principal principalmente cerca algumas alguns algum alguma também enquanto durante contra desde após antes além porém portanto isto aqui ali lá nesse nessa neste nesta desse dessa deste desta àquele qualquer quais qualquer chamado chamada chamados chamadas exemplo ex outro cujo cuja`
    .split(/\s+/)
    .map((w) => fold(w)),
);

const WORD_RE = /[\p{L}\p{N}][\p{L}\p{N}\-²³]*/gu;

export function splitSentences(text) {
  return text
    .split(/\n+/)
    .flatMap((line) => line.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, '').split(/(?<=[.!?])\s+(?=[\p{Lu}\d"“(])/u))
    .map((s) => s.trim())
    .filter((s) => {
      const n = (s.match(WORD_RE) || []).length;
      return n >= 5 && n <= 70;
    });
}

function tokens(sentence) {
  return (sentence.match(WORD_RE) || []).map((w, i) => ({ raw: w, key: fold(w), index: i }));
}

// Terminações típicas de verbos e particípios: evitamos usá-los como termo-chave (preferimos substantivos).
const VERBISH = /(-(?:lo|la|los|las|se|me|te)|rre|ar|er|ir|am|em|ou|ava|avam|ia|iam|ndo|ece|ecem|ende|endem|ado|ados|ada|adas|ido|idos|ida|idas|ível|mente)$/;
const isContent = (t) => (/^\d+$/.test(t.key) ? t.key.length >= 2 : t.key.length >= 3 && !STOPWORDS.has(t.key));
// eslint-disable-next-line no-unused-vars
const isGoodTerm = (t, tf) => isContent(t) && (/^\d/.test(t.key) || /^\p{Lu}/u.test(t.raw) || !VERBISH.test(t.key));

function termStats(sentences) {
  const tf = new Map();
  const df = new Map();
  for (const s of sentences) {
    const seen = new Set();
    for (const t of tokens(s)) {
      if (!isContent(t)) continue;
      tf.set(t.key, (tf.get(t.key) || 0) + 1);
      if (!seen.has(t.key)) df.set(t.key, (df.get(t.key) || 0) + 1), seen.add(t.key);
    }
  }
  return { tf, df };
}

function scoreSentences(sentences, tf) {
  return sentences.map((s, i) => {
    const content = tokens(s).filter(isContent);
    const sum = content.reduce((acc, t) => acc + (tf.get(t.key) || 0), 0);
    const position = i === 0 ? 1.3 : 1; // a primeira frase costuma apresentar o tema
    return { s, i, score: (sum / Math.sqrt(content.length + 1)) * position };
  });
}

function termType(raw) {
  if (/^\d/.test(raw)) return 'numero';
  if (/^\p{Lu}/u.test(raw)) return 'nome';
  return 'termo';
}

// Melhor termo-chave de uma frase: frequente no texto, longo, nome próprio ou número, e que não seja a 1ª palavra.
function pickKeyword(sentence, tf, used) {
  const cands = tokens(sentence).filter((t) => isGoodTerm(t, tf) && !used.has(t.key) && t.raw.length >= 2);
  let best = null;
  for (const t of cands) {
    const type = termType(t.raw);
    if (type === 'nome' && t.index === 0) continue; // maiúscula só por começar a frase
    const score = (tf.get(t.key) || 1) * 1.5 + Math.min(t.raw.length, 12) / 4 + (type === 'numero' ? 2 : type === 'nome' ? 1.5 : 0);
    if (!best || score > best.score) best = { ...t, type, score };
  }
  return best;
}

function blank(sentence, raw) {
  const re = new RegExp(`(^|[^\\p{L}\\p{N}])${raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[^\\p{L}\\p{N}])`, 'u');
  return sentence.replace(re, '$1_____');
}

function definition(sentence) {
  const m = sentence.match(/^(?:(?:O|A|Os|As|Um|Uma)\s+)?([^,;:]{3,50}?)\s+(é|são)\s+(?:o|a|os|as|um|uma)\s+(.{15,240}?)[.!]?$/u);
  if (!m) return null;
  const subject = m[1].trim();
  if (subject.split(/\s+/).length > 6 || /^(isso|isto|ela|ele|esse|essa|este|esta|que)$/i.test(subject)) return null;
  const answer = m[3].trim().replace(/[.;]$/, '');
  return { pergunta: `O que ${m[2]} ${subject.charAt(0).toLowerCase() + subject.slice(1)}?`, resposta: answer.charAt(0).toUpperCase() + answer.slice(1) };
}

function numberDistractors(raw) {
  const n = Number.parseFloat(raw.replace(',', '.'));
  if (!Number.isFinite(n)) return [];
  const step = Number.isInteger(n) ? (n >= 1000 ? 10 : Math.max(1, Math.round(n * 0.25))) : n * 0.25;
  return [n + step, n - step, n + 2 * step, n * 2].filter((x) => x > 0 && x !== n).map((x) => (Number.isInteger(n) ? String(Math.round(x)) : x.toFixed(1).replace('.', ',')));
}

function distractorsFor(kw, pool) {
  const sameType = pool.filter((p) => p.type === kw.type && p.key !== kw.key);
  const ranked = sameType.sort((a, b) => Math.abs(a.raw.length - kw.raw.length) - Math.abs(b.raw.length - kw.raw.length) || b.freq - a.freq);
  const out = [];
  const seen = new Set([kw.key]);
  const push = (raw) => { const k = fold(raw); if (!seen.has(k)) { seen.add(k); out.push(raw); } };
  ranked.forEach((p) => push(p.raw));
  if (kw.type === 'numero') numberDistractors(kw.raw).forEach(push);
  if (out.length < 3) pool.filter((p) => p.key !== kw.key && p.type !== 'numero').forEach((p) => push(p.raw));
  return out.slice(0, 3);
}

const truncate = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);

export function generateLocal(text, { random = Math.random } = {}) {
  const sentences = splitSentences(text);
  if (sentences.length < 3) {
    const err = new Error('poucas frases');
    err.code = 'LOCAL_INSUFICIENTE';
    throw err;
  }
  const { tf } = termStats(sentences);
  const scored = scoreSentences(sentences, tf);
  const ranked = [...scored].sort((a, b) => b.score - a.score);
  const counts = itemCounts(text);

  // Resumo: ~30% das frases (de 3 a 8), na ordem original do texto
  const nSummary = Math.min(8, Math.max(3, Math.round(sentences.length * 0.3)));
  const summary = ranked.slice(0, nSummary).sort((a, b) => a.i - b.i).map((x) => x.s);
  let resumo = summary.join(' ');
  if (resumo.length < 80) resumo = sentences.slice(0, 4).join(' ');

  // Pool de termos-chave do texto inteiro, para distratores
  const pool = [];
  const poolSeen = new Set();
  for (const s of sentences) {
    for (const t of tokens(s)) {
      if (!isGoodTerm(t, tf) || poolSeen.has(t.key) || t.raw.length < 2) continue;
      const type = termType(t.raw);
      if (type === 'nome' && t.index === 0) continue;
      poolSeen.add(t.key);
      pool.push({ raw: t.raw, key: t.key, type, freq: tf.get(t.key) || 1 });
    }
  }

  // Flashcards: definições primeiro, depois lacunas nas frases mais importantes
  const flashcards = [];
  const usedQuestion = new Set();
  const usedSentence = new Set();
  for (const { s } of ranked) {
    if (flashcards.length >= counts.flashcards) break;
    const d = definition(s);
    if (d && !usedQuestion.has(fold(d.pergunta))) {
      usedQuestion.add(fold(d.pergunta));
      usedSentence.add(s);
      flashcards.push(d);
    }
  }
  const usedKw = new Set();
  for (const { s } of ranked) {
    if (flashcards.length >= counts.flashcards) break;
    if (usedSentence.has(s)) continue;
    const kw = pickKeyword(s, tf, usedKw);
    if (!kw) continue;
    usedKw.add(kw.key);
    usedSentence.add(s);
    flashcards.push({ pergunta: `Complete: ${truncate(blank(s, kw.raw), 380)}`, resposta: kw.raw });
  }

  // Quiz: lacunas com distratores do mesmo tipo; prioriza frases ainda não usadas nos flashcards
  const quiz = [];
  const quizKw = new Set();
  const order = [...ranked.filter((x) => !usedSentence.has(x.s)), ...ranked.filter((x) => usedSentence.has(x.s))];
  for (const { s } of order) {
    if (quiz.length >= counts.quiz) break;
    const kw = pickKeyword(s, tf, quizKw);
    if (!kw) continue;
    const wrong = distractorsFor(kw, pool);
    if (wrong.length < 3) continue;
    quizKw.add(kw.key);
    quiz.push({
      pergunta: `Qual termo completa corretamente a frase? “${truncate(blank(s, kw.raw), 420)}”`,
      alternativas: [kw.raw, ...wrong],
      indiceCorreto: 0,
      explicacao: truncate(`Trecho do texto: “${s}”`, 780),
    });
  }

  try {
    return validateStudyMaterial({ resumo: truncate(resumo, 5900), flashcards, quiz }, { random });
  } catch (e) {
    const err = new Error(`material insuficiente: ${e.message}`);
    err.code = 'LOCAL_INSUFICIENTE';
    throw err;
  }
}
