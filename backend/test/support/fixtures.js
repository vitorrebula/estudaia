import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export const SAMPLE_TEXT =
  'A fotossíntese é o processo pelo qual plantas, algas e algumas bactérias convertem energia luminosa em energia química. ' +
  'Ela ocorre principalmente nos cloroplastos, organelas que contêm o pigmento clorofila. ' +
  'Na fase clara, a luz é absorvida e a água é quebrada, liberando oxigênio. ' +
  'Na fase escura, ou ciclo de Calvin, o gás carbônico é fixado e transformado em glicose. ' +
  'A equação geral é 6 CO2 + 6 H2O + luz resulta em C6H12O6 + 6 O2.';

export function validMaterial(overrides = {}) {
  return {
    resumo:
      'A fotossíntese converte energia luminosa em energia química. Ocorre nos cloroplastos, que têm clorofila, e tem fase clara e fase escura (ciclo de Calvin).',
    flashcards: [
      { pergunta: 'Onde ocorre a fotossíntese?', resposta: 'Nos cloroplastos.' },
      { pergunta: 'Qual pigmento absorve a luz?', resposta: 'A clorofila.' },
      { pergunta: 'O que a fase clara libera?', resposta: 'Oxigênio.' },
      { pergunta: 'Como se chama a fase escura?', resposta: 'Ciclo de Calvin.' },
      { pergunta: 'Qual açúcar é produzido?', resposta: 'Glicose.' },
    ],
    quiz: [
      {
        pergunta: 'Em qual organela ocorre a fotossíntese?',
        alternativas: ['Cloroplasto', 'Mitocôndria', 'Ribossomo', 'Núcleo'],
        indiceCorreto: 0,
        explicacao: 'O texto diz que ocorre nos cloroplastos.',
      },
      {
        pergunta: 'O que é liberado na fase clara?',
        alternativas: ['Gás carbônico', 'Oxigênio', 'Glicose', 'Nitrogênio'],
        indiceCorreto: 1,
        explicacao: 'A quebra da água libera oxigênio.',
      },
      {
        pergunta: 'O ciclo de Calvin corresponde a qual fase?',
        alternativas: ['Fase clara', 'Fase luminosa', 'Fase escura', 'Fase final'],
        indiceCorreto: 2,
        explicacao: 'O texto chama a fase escura de ciclo de Calvin.',
      },
    ],
    ...overrides,
  };
}

// Cliente de IA simulado: devolve respostas programadas sem consumir cota.
export function fakeAi(...responses) {
  const calls = [];
  let i = 0;
  return {
    calls,
    model: 'fake',
    async generate(text) {
      calls.push(text);
      const r = responses[Math.min(i++, responses.length - 1)];
      if (typeof r === 'function') return r(text);
      if (r instanceof Error) throw r;
      return { text: typeof r === 'string' ? r : JSON.stringify(r), usage: { totalTokens: 100 }, latencyMs: 5 };
    },
  };
}

export async function makeTextPdf(text = SAMPLE_TEXT) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([595, 842]);
  const words = text.normalize('NFD').replace(/[̀-ͯ]/g, '').split(' ');
  let line = '';
  let y = 800;
  for (const w of words) {
    if ((line + w).length > 85) {
      page.drawText(line, { x: 40, y, size: 10, font });
      y -= 14;
      line = '';
    }
    line += w + ' ';
  }
  page.drawText(line, { x: 40, y, size: 10, font });
  return Buffer.from(await doc.save());
}

// PDF "digitalizado": só desenhos, nenhum texto selecionável
export async function makeImageOnlyPdf() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  for (let i = 0; i < 20; i++) page.drawRectangle({ x: 40, y: 780 - i * 30, width: 500, height: 12, color: rgb(0.2, 0.2, 0.2) });
  return Buffer.from(await doc.save());
}

export function silentLogger() {
  const lines = [];
  const rec = (level) => (event, meta) => lines.push({ level, event, ...meta });
  return { lines, info: rec('info'), warn: rec('warn'), error: rec('error') };
}
