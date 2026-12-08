import { z } from 'zod';

// Esquema que o backend exige da resposta da IA antes de repassá-la ao front-end (RF13, RNF05).
const nonEmpty = (max) => z.string().trim().min(1).max(max);

export const studySchema = z
  .object({
    resumo: z.string().trim().min(80).max(6000),
    flashcards: z
      .array(z.object({ pergunta: nonEmpty(400), resposta: nonEmpty(800) }).strict())
      .min(3)
      .max(15),
    quiz: z
      .array(
        z
          .object({
            pergunta: nonEmpty(500),
            alternativas: z.array(nonEmpty(300)).length(4),
            indiceCorreto: z.number().int().min(0).max(3),
            explicacao: z.string().trim().max(800).optional().default(''),
          })
          .strict()
          .refine(
            (q) => new Set(q.alternativas.map((a) => a.toLowerCase())).size === 4,
            'alternativas repetidas',
          ),
      )
      .min(3)
      .max(10),
  })
  .strict();

// Esquema equivalente no formato aceito pelo modo JSON do Gemini (responseSchema).
export const geminiResponseSchema = {
  type: 'OBJECT',
  properties: {
    resumo: { type: 'STRING', description: 'Resumo fiel do conteúdo, em português, em parágrafos curtos.' },
    flashcards: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { pergunta: { type: 'STRING' }, resposta: { type: 'STRING' } },
        required: ['pergunta', 'resposta'],
        propertyOrdering: ['pergunta', 'resposta'],
      },
    },
    quiz: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          pergunta: { type: 'STRING' },
          alternativas: { type: 'ARRAY', items: { type: 'STRING' } },
          indiceCorreto: { type: 'INTEGER', description: 'Índice (0 a 3) da alternativa correta.' },
          explicacao: { type: 'STRING', description: 'Por que a alternativa correta está certa, com base no texto.' },
        },
        required: ['pergunta', 'alternativas', 'indiceCorreto', 'explicacao'],
        propertyOrdering: ['pergunta', 'alternativas', 'indiceCorreto', 'explicacao'],
      },
    },
  },
  required: ['resumo', 'flashcards', 'quiz'],
  propertyOrdering: ['resumo', 'flashcards', 'quiz'],
};

// Extrai o objeto JSON da saída do modelo. Aceita JSON puro ou envolto em bloco de código
// ou com texto ao redor (decisão de projeto para o CTI07); qualquer outra coisa é rejeitada.
export function parseModelOutput(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') throw new Error('resposta vazia');
  let s = raw.trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();
  if (!s.startsWith('{')) {
    const start = s.indexOf('{');
    const end = s.lastIndexOf('}');
    if (start === -1 || end <= start) throw new Error('nenhum objeto JSON encontrado');
    s = s.slice(start, end + 1);
  }
  return JSON.parse(s);
}

function dedupeFlashcards(cards) {
  const seen = new Set();
  return cards.filter((c) => {
    const key = c.pergunta.toLowerCase().replace(/\W+/g, ' ').trim();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Embaralha as alternativas para o gabarito não ficar sempre na mesma posição.
export function shuffleQuestion(q, random = Math.random) {
  const order = [0, 1, 2, 3];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    ...q,
    alternativas: order.map((i) => q.alternativas[i]),
    indiceCorreto: order.indexOf(q.indiceCorreto),
  };
}

// Valida e normaliza. Lança erro com a descrição do problema se o formato estiver errado.
export function validateStudyMaterial(data, { random = Math.random } = {}) {
  const deduped =
    data && Array.isArray(data.flashcards) ? { ...data, flashcards: dedupeFlashcards(data.flashcards) } : data;
  const result = studySchema.safeParse(deduped);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new Error(`esquema inválido em ${issue.path.join('.') || '(raiz)'}: ${issue.message}`);
  }
  return { ...result.data, quiz: result.data.quiz.map((q) => shuffleQuestion(q, random)) };
}
