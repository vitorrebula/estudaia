// Exportação em markdown (RF18)
const LETTERS = ['A', 'B', 'C', 'D'];

export function toMarkdown({ resumo, flashcards, quiz }) {
  const lines = ['# Material de estudo — EstudaIA', '', '> Conteúdo gerado por IA. Confira com o material original.', '', '## Resumo', '', resumo.trim(), '', '## Flashcards', ''];
  flashcards.forEach((c, i) => lines.push(`${i + 1}. **${c.pergunta}**`, `   - ${c.resposta}`));
  lines.push('', '## Quiz', '');
  quiz.forEach((q, i) => {
    lines.push(`### ${i + 1}. ${q.pergunta}`, '');
    q.alternativas.forEach((a, j) => lines.push(`- ${LETTERS[j]}) ${a}`));
    lines.push('');
  });
  lines.push('## Gabarito', '');
  quiz.forEach((q, i) => {
    lines.push(`${i + 1}. ${LETTERS[q.indiceCorreto]}) ${q.alternativas[q.indiceCorreto]}${q.explicacao ? ` — ${q.explicacao}` : ''}`);
  });
  return lines.join('\n') + '\n';
}

export function downloadText(filename, content) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
