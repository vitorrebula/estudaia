import { useState } from 'react';
import { computeScore } from '../lib/score.js';

const LETTERS = ['A', 'B', 'C', 'D'];

export default function Quiz({ questions }) {
  const [answers, setAnswers] = useState({});
  const score = computeScore(questions, answers);

  const answer = (qi, ai) => setAnswers((prev) => (prev[qi] !== undefined ? prev : { ...prev, [qi]: ai }));

  return (
    <section aria-label="Quiz">
      <div className="section-head">
        <h2>Quiz</h2>
        <span className="score-pill" aria-live="polite">
          Acertos: {score.correct} de {score.answered} respondidas
        </span>
      </div>
      <ol className="quiz">
        {questions.map((q, qi) => {
          const chosen = answers[qi];
          const done = chosen !== undefined;
          const right = done && chosen === q.indiceCorreto;
          return (
            <li key={qi} className="question">
              <fieldset>
                <legend>{qi + 1}. {q.pergunta}</legend>
                <div className="options">
                  {q.alternativas.map((alt, ai) => {
                    let state = '';
                    if (done && ai === q.indiceCorreto) state = 'correct';
                    else if (done && ai === chosen) state = 'wrong';
                    return (
                      <button
                        key={ai}
                        type="button"
                        className={`option ${state}`}
                        onClick={() => answer(qi, ai)}
                        disabled={done}
                        aria-pressed={chosen === ai}
                      >
                        <span className="letter">{LETTERS[ai]}</span>
                        <span>{alt}</span>
                        {state === 'correct' && <span className="sr-only"> (resposta correta)</span>}
                        {state === 'wrong' && <span className="sr-only"> (sua resposta, incorreta)</span>}
                      </button>
                    );
                  })}
                </div>
                {done && (
                  <p className={`feedback ${right ? 'ok' : 'bad'}`} role="status">
                    {right ? 'Você acertou!' : `Resposta incorreta. A correta é ${LETTERS[q.indiceCorreto]}) ${q.alternativas[q.indiceCorreto].replace(/[.!?]\s*$/, '')}.`}
                    {q.explicacao && <span className="explanation"> {q.explicacao}</span>}
                  </p>
                )}
              </fieldset>
            </li>
          );
        })}
      </ol>
      {score.finished && (
        <div className="final-score" role="status">
          <p className="final-number">{score.correct} de {score.total}</p>
          <p>Pontuação final: {score.percent}% de acertos.</p>
          <button type="button" className="ghost" onClick={() => setAnswers({})}>Refazer quiz</button>
        </div>
      )}
    </section>
  );
}
