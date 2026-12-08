// Pontuação do quiz (RF09). answers: { [indiceDaQuestao]: indiceDaAlternativaEscolhida }
export function computeScore(quiz, answers) {
  let correct = 0;
  let answered = 0;
  quiz.forEach((q, i) => {
    if (answers[i] === undefined || answers[i] === null) return;
    answered += 1;
    if (answers[i] === q.indiceCorreto) correct += 1;
  });
  const total = quiz.length;
  return {
    correct,
    answered,
    total,
    finished: total > 0 && answered === total,
    percent: total === 0 ? 0 : Math.round((correct / total) * 100),
  };
}
