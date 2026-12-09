// Repetição espaçada pelo método de Leitner, adaptado a uma sessão de revisão.
// Cada cartão está numa caixa (1 a 3). Errei → volta à caixa 1 e reaparece logo;
// Difícil → mesma caixa, reaparece um pouco depois; Acertei → sobe uma caixa; na caixa 3 está dominado e sai da fila.
export const MASTERED_BOX = 3;
const GAP = { errei: 2, dificil: 4 };

export function initLeitner(n) {
  return { boxes: Array(n).fill(1), queue: Array.from({ length: n }, (_, i) => i) };
}

// Garante um estado coerente com a quantidade atual de cartões (ex.: depois de editar).
export function normalizeLeitner(state, n) {
  if (!state || !Array.isArray(state.boxes) || state.boxes.length !== n) return initLeitner(n);
  const queue = state.queue.filter((i) => Number.isInteger(i) && i >= 0 && i < n);
  return { boxes: state.boxes.map((b) => Math.min(MASTERED_BOX, Math.max(1, b | 0))), queue };
}

export function rate(state, rating) {
  if (!state.queue.length) return state;
  const [card, ...rest] = state.queue;
  const boxes = [...state.boxes];
  if (rating === 'acertei') {
    boxes[card] = Math.min(MASTERED_BOX, boxes[card] + 1);
    return { boxes, queue: boxes[card] >= MASTERED_BOX ? rest : [...rest, card] };
  }
  if (rating === 'errei') boxes[card] = 1;
  const pos = Math.min(GAP[rating] ?? rest.length, rest.length);
  return { boxes, queue: [...rest.slice(0, pos), card, ...rest.slice(pos)] };
}

export function leitnerStats(state) {
  const mastered = state.boxes.filter((b) => b >= MASTERED_BOX).length;
  return { mastered, total: state.boxes.length, remaining: state.queue.length, done: state.queue.length === 0 };
}
