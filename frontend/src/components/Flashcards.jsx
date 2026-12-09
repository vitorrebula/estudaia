import { useEffect, useState } from 'react';
import { leitnerStats, normalizeLeitner, rate, initLeitner } from '../lib/leitner.js';

const MODES = [
  { id: 'navegar', label: 'Navegar' },
  { id: 'revisar', label: 'Revisar' },
  { id: 'editar', label: 'Editar' },
];

function Card({ card, flipped, onFlip }) {
  return (
    <button
      type="button"
      className={`flashcard ${flipped ? 'flipped' : ''}`}
      onClick={onFlip}
      aria-label={flipped ? 'Resposta. Clique para ver a pergunta' : 'Pergunta. Clique para ver a resposta'}
    >
      <span className="flashcard-side">{flipped ? 'Resposta' : 'Pergunta'}</span>
      <span className="flashcard-text">{flipped ? card.resposta : card.pergunta}</span>
      <span className="flashcard-hint">{flipped ? 'Clique para voltar à pergunta' : 'Clique para virar'}</span>
    </button>
  );
}

function Browse({ cards }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const i = Math.min(index, cards.length - 1);
  const go = (delta) => {
    setIndex(Math.min(cards.length - 1, Math.max(0, i + delta)));
    setFlipped(false);
  };
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select')) return;
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return (
    <>
      <p className="muted center-text" aria-live="polite">Cartão {i + 1} de {cards.length}</p>
      <Card card={cards[i]} flipped={flipped} onFlip={() => setFlipped((f) => !f)} />
      <div className="row center">
        <button type="button" className="ghost" onClick={() => go(-1)} disabled={i === 0}>← Anterior</button>
        <button type="button" className="ghost" onClick={() => setFlipped((f) => !f)}>Virar</button>
        <button type="button" className="ghost" onClick={() => go(1)} disabled={i === cards.length - 1}>Próximo →</button>
      </div>
    </>
  );
}

function Review({ cards, srs, onSrsChange }) {
  const state = normalizeLeitner(srs, cards.length);
  const stats = leitnerStats(state);
  const [flipped, setFlipped] = useState(false);
  const current = state.queue[0];

  const answer = (rating) => {
    onSrsChange(rate(state, rating));
    setFlipped(false);
  };

  return (
    <>
      <div className="progress" aria-label={`${stats.mastered} de ${stats.total} cartões dominados`}>
        <div className="progress-bar" style={{ width: `${(stats.mastered / stats.total) * 100}%` }} />
      </div>
      <p className="muted center-text" aria-live="polite">
        Dominados: {stats.mastered} de {stats.total} · na fila: {stats.remaining}
      </p>
      {stats.done ? (
        <div className="final-score" role="status">
          <p className="final-number">Tudo dominado!</p>
          <p>Você acertou todos os cartões duas vezes seguidas.</p>
          <button type="button" className="ghost" onClick={() => onSrsChange(initLeitner(cards.length))}>Recomeçar revisão</button>
        </div>
      ) : (
        <>
          <Card card={cards[current]} flipped={flipped} onFlip={() => setFlipped((f) => !f)} />
          {flipped ? (
            <div className="row center rating" role="group" aria-label="Como foi?">
              <button type="button" className="rate bad" onClick={() => answer('errei')}>Errei</button>
              <button type="button" className="rate mid" onClick={() => answer('dificil')}>Difícil</button>
              <button type="button" className="rate good" onClick={() => answer('acertei')}>Acertei</button>
            </div>
          ) : (
            <div className="row center">
              <button type="button" className="primary" onClick={() => setFlipped(true)}>Mostrar resposta</button>
            </div>
          )}
          <p className="muted small center-text">
            Errou? O cartão volta logo. Acertou duas vezes seguidas? Ele sai da fila. O progresso fica salvo neste navegador.
          </p>
        </>
      )}
    </>
  );
}

function Editor({ cards, onSave }) {
  const [draft, setDraft] = useState(cards.map((c) => ({ ...c })));
  const [error, setError] = useState(null);
  const update = (i, field, value) => setDraft((d) => d.map((c, j) => (j === i ? { ...c, [field]: value } : c)));
  const save = () => {
    const clean = draft.map((c) => ({ pergunta: c.pergunta.trim(), resposta: c.resposta.trim() })).filter((c) => c.pergunta || c.resposta);
    if (clean.some((c) => !c.pergunta || !c.resposta)) return setError('Preencha a pergunta e a resposta de todos os cartões (ou exclua os incompletos).');
    if (!clean.length) return setError('Mantenha pelo menos um cartão.');
    setError(null);
    onSave(clean);
  };
  return (
    <div className="editor">
      {draft.map((c, i) => (
        <div className="editor-card" key={i}>
          <span className="letter">{i + 1}</span>
          <div className="editor-fields">
            <label>
              <span className="sr-only">Pergunta {i + 1}</span>
              <textarea rows={2} value={c.pergunta} placeholder="Pergunta" onChange={(e) => update(i, 'pergunta', e.target.value)} aria-label={`Pergunta ${i + 1}`} />
            </label>
            <label>
              <span className="sr-only">Resposta {i + 1}</span>
              <textarea rows={2} value={c.resposta} placeholder="Resposta" onChange={(e) => update(i, 'resposta', e.target.value)} aria-label={`Resposta ${i + 1}`} />
            </label>
          </div>
          <button type="button" className="ghost small-btn" onClick={() => setDraft((d) => d.filter((_, j) => j !== i))} aria-label={`Excluir cartão ${i + 1}`}>Excluir</button>
        </div>
      ))}
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="row">
        <button type="button" className="ghost" onClick={() => setDraft((d) => [...d, { pergunta: '', resposta: '' }])}>+ Adicionar cartão</button>
        <button type="button" className="primary" onClick={save}>Salvar cartões</button>
      </div>
    </div>
  );
}

export default function Flashcards({ cards, srs, onSrsChange, onCardsChange }) {
  const [mode, setMode] = useState('navegar');
  return (
    <section aria-label="Flashcards">
      <div className="section-head">
        <h2>Flashcards</h2>
        <div className="segmented small" role="tablist" aria-label="Modo dos flashcards">
          {MODES.map((m) => (
            <button key={m.id} type="button" role="tab" aria-selected={mode === m.id} className={mode === m.id ? 'active' : ''} onClick={() => setMode(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
      </div>
      {mode === 'navegar' && <Browse cards={cards} />}
      {mode === 'revisar' && <Review cards={cards} srs={srs} onSrsChange={onSrsChange} />}
      {mode === 'editar' && <Editor cards={cards} onSave={(c) => { onCardsChange(c); setMode('navegar'); }} />}
    </section>
  );
}
