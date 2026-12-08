export const RESULT = {
  resumo: 'A fotossíntese converte luz em energia química.\nOcorre nos cloroplastos.',
  flashcards: [
    { pergunta: 'Onde ocorre?', resposta: 'Nos cloroplastos.' },
    { pergunta: 'Qual pigmento?', resposta: 'Clorofila.' },
    { pergunta: 'O que a fase clara libera?', resposta: 'Oxigênio.' },
  ],
  quiz: [
    { pergunta: 'Organela da fotossíntese?', alternativas: ['Mitocôndria', 'Cloroplasto', 'Ribossomo', 'Núcleo'], indiceCorreto: 1, explicacao: 'Diz o texto.' },
    { pergunta: 'Gás liberado?', alternativas: ['Oxigênio', 'Hélio', 'Neônio', 'Argônio'], indiceCorreto: 0, explicacao: '' },
    { pergunta: 'Fase escura?', alternativas: ['Krebs', 'Calvin', 'Glicólise', 'Fermentação'], indiceCorreto: 1, explicacao: '' },
  ],
  meta: { requestId: 'abc12345-0000' },
};
export const LONG_TEXT = 'A fotossíntese é um processo biológico importante. '.repeat(8);
