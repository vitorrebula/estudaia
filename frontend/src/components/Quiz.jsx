import { useEffect, useState } from 'react';
import { CheckIcon, TimerIcon, XIcon, ArrowCounterClockwiseIcon } from '@phosphor-icons/react';
import { computeScore } from '../lib/score.js';

const LETTERS = ['A', 'B', 'C', 'D'];
const clock = (ms) => {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};
const strip = (s) => s.replace(/[.!?]\s*$/, '');

export default function Quiz({ questions, onFinish, now = () => Date.now() }) {
  const [mode, setMode] = useState('pratica'); // pratica: correção imediata · prova: correção só no final
  const [subset, setSubset] = useState(() => questions.map((_, i) => i));
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [startedAt, setStartedAt] = useState(() => now());
  const [elapsed, setElapsed] = useState(0);

  const round = subset.map((i) => questions[i]);
  const reveal = mode === 'pratica' || submitted;
  const score = computeScore(round, answers);
  const finished = mode === 'pratica' ? score.finished : submitted;
  const running = mode === 'prova' && !submitted;

  useEffect(() => {
    if (!running) return undefined;
    const t = setInterval(() => setElapsed(now() - startedAt), 1000);
    return () => clearInterval(t);
  }, [running, startedAt, now]);

  useEffect(() => {
    if (finished && subset.length === questions.length) onFinish?.(score.percent);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  const restart = (indices, nextMode = mode) => {
    setMode(nextMode);
    setSubset(indices);
    setAnswers({});
    setSubmitted(false);
    setStartedAt(now());
    setElapsed(0);
  };

  const choose = (qi, ai) => {
    if (mode === 'pratica') setAnswers((p) => (p[qi] !== undefined ? p : { ...p, [qi]: ai }));
    else if (!submitted) setAnswers((p) => ({ ...p, [qi]: ai }));
  };

  const wrong = subset.filter((qIndex, k) => answers[k] !== questions[qIndex].indiceCorreto);
  const unanswered = round.length - score.answered;

  return (
    <section aria-label="Quiz">
      <div className="section-head">
        <h2>Quiz</h2>
        <div className="segmented small" role="tablist" aria-label="Modo do quiz">
          <button type="button" role="tab" aria-selected={mode === 'pratica'} className={mode === 'pratica' ? 'active' : ''} onClick={() => restart(questions.map((_, i) => i), 'pratica')}>Prática</button>
          <button type="button" role="tab" aria-selected={mode === 'prova'} className={mode === 'prova' ? 'active' : ''} onClick={() => restart(questions.map((_, i) => i), 'prova')}>Modo prova</button>
        </div>
      </div>
      <div className="quiz-bar">
        {mode === 'prova' ? (
          <span className="score-pill" aria-live="off"><TimerIcon size={15} weight="bold" aria-hidden="true" /><span className="mono">{clock(elapsed)} · {score.answered} de {round.length} respondidas</span></span>
        ) : (
          <span className="score-pill" aria-live="polite">Acertos: {score.correct} de {score.answered} respondidas</span>
        )}
        {subset.length < questions.length && <span className="muted small">Refazendo {subset.length} questão(ões) que você errou</span>}
      </div>
      <div className="quiz-progress" aria-hidden="true"><span style={{ transform: `scaleX(${round.length ? score.answered / round.length : 0})` }} /></div>
      {mode === 'prova' && !submitted && <p className="muted small">No modo prova, a correção aparece só quando você finalizar. Você pode mudar as respostas até lá.</p>}

      <ol className="quiz">
        {round.map((q, qi) => {
          const chosen = answers[qi];
          const done = chosen !== undefined;
          const right = done && chosen === q.indiceCorreto;
          return (
            <li key={`${subset[qi]}-${qi}`} className="question">
              <fieldset>
                <legend><span className="qn">{qi + 1}.</span> {q.pergunta}</legend>
                <div className="options">
                  {q.alternativas.map((alt, ai) => {
                    let state = '';
                    if (reveal && done && ai === q.indiceCorreto) state = 'correct';
                    else if (reveal && done && ai === chosen) state = 'wrong';
                    else if (reveal && submitted && ai === q.indiceCorreto) state = 'correct';
                    else if (!reveal && ai === chosen) state = 'selected';
                    return (
                      <button
                        key={ai}
                        type="button"
                        className={`option ${state}`}
                        onClick={() => choose(qi, ai)}
                        disabled={mode === 'pratica' ? done : submitted}
                        aria-pressed={chosen === ai}
                      >
                        <span className="letter">{LETTERS[ai]}</span>
                        <span>{alt}</span>
                        {state === 'correct' && <><CheckIcon className="state-icon" size={18} weight="bold" aria-hidden="true" /><span className="sr-only"> (resposta correta)</span></>}
                        {state === 'wrong' && <><XIcon className="state-icon" size={18} weight="bold" aria-hidden="true" /><span className="sr-only"> (sua resposta, incorreta)</span></>}
                      </button>
                    );
                  })}
                </div>
                {reveal && (done || submitted) && (
                  <p className={`feedback ${right ? 'ok' : 'bad'}`} role="status">
                    {right ? 'Você acertou!' : `${done ? 'Resposta incorreta' : 'Sem resposta'}. A correta é ${LETTERS[q.indiceCorreto]}) ${strip(q.alternativas[q.indiceCorreto])}.`}
                    {q.explicacao && <span className="explanation"> {q.explicacao}</span>}
                  </p>
                )}
              </fieldset>
            </li>
          );
        })}
      </ol>

      {mode === 'prova' && !submitted && (
        <div className="row center finish-row">
          <button type="button" className="btn primary btn-lg" onClick={() => { setElapsed(now() - startedAt); setSubmitted(true); }}>
            Finalizar prova{unanswered > 0 ? ` (${unanswered} sem resposta)` : ''}
          </button>
        </div>
      )}

      {finished && (
        <div className="final-score" role="status">
          <p className="final-number">{score.correct} de {round.length}</p>
          <p>
            Pontuação final: {round.length ? Math.round((score.correct / round.length) * 100) : 0}% de acertos.
            {mode === 'prova' && ` Tempo: ${clock(elapsed)}.`}
          </p>
          <div className="row center">
            {wrong.length > 0 && wrong.length < round.length && (
              <button type="button" className="btn primary" onClick={() => restart(wrong)}>Refazer só as erradas ({wrong.length})</button>
            )}
            <button type="button" className="btn ghost" onClick={() => restart(questions.map((_, i) => i))}><ArrowCounterClockwiseIcon size={16} aria-hidden="true" />Refazer quiz</button>
          </div>
        </div>
      )}
    </section>
  );
}
