import { useEffect, useState } from 'react';
import { ArrowLeftIcon, ArrowRightIcon, ArrowsClockwiseIcon, PlusIcon, TrashIcon, ArrowCounterClockwiseIcon } from '@phosphor-icons/react';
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
      <span className="flash-inner">
        <span className="face front" aria-hidden={flipped}>
          <span className="flashcard-side">Pergunta</span>
          <span className="flashcard-text">{card.pergunta}</span>
          <span className="flashcard-hint">Clique ou toque para virar</span>
        </span>
        <span className="face back" aria-hidden={!flipped}>
          {flipped && (
            <>
              <span className="flashcard-side">Resposta</span>
              <span className="flashcard-text">{card.resposta}</span>
              <span className="flashcard-hint">Clique para voltar à pergunta</span>
            </>
          )}
        </span>
      </span>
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
      <div className="progress" aria-hidden="true">
        <div className="progress-bar" style={{ transform: `scaleX(${(i + 1) / cards.length})` }} />
      </div>
      <p className="flash-meta" aria-live="polite"><span className="mono">Cartão {i + 1} de {cards.length}</span></p>
      <Card card={cards[i]} flipped={flipped} onFlip={() => setFlipped((f) => !f)} />
      <div className="flash-nav">
        <button type="button" className="btn ghost" onClick={() => go(-1)} disabled={i === 0}><ArrowLeftIcon size={16} aria-hidden="true" />Anterior</button>
        <button type="button" className="btn quiet" onClick={() => setFlipped((f) => !f)}><ArrowsClockwiseIcon size={16} aria-hidden="true" />Virar</button>
        <button type="button" className="btn ghost" onClick={() => go(1)} disabled={i === cards.length - 1}>Próximo<ArrowRightIcon size={16} aria-hidden="true" /></button>
      </div>
      <p className="muted small center-text keyboard-tip">Dica: use as setas do teclado para navegar.</p>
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
        <div className="progress-bar" style={{ transform: `scaleX(${stats.mastered / stats.total})` }} />
      </div>
      <p className="flash-meta" aria-live="polite">
        Dominados: {stats.mastered} de {stats.total} · na fila: {stats.remaining}
      </p>
      {stats.done ? (
        <div className="final-score" role="status">
          <p className="final-number">Tudo dominado!</p>
          <p>Você acertou todos os cartões duas vezes seguidas.</p>
          <button type="button" className="btn ghost" onClick={() => onSrsChange(initLeitner(cards.length))}><ArrowCounterClockwiseIcon size={16} aria-hidden="true" />Recomeçar revisão</button>
        </div>
      ) : (
        <>
          <Card card={cards[current]} flipped={flipped} onFlip={() => setFlipped((f) => !f)} />
          {flipped ? (
            <div className="rating" role="group" aria-label="Como foi?">
              <button type="button" className="rate bad" onClick={() => answer('errei')} aria-label="Errei">Errei<small aria-hidden="true">volta logo</small></button>
              <button type="button" className="rate mid" onClick={() => answer('dificil')} aria-label="Difícil">Difícil<small aria-hidden="true">volta depois</small></button>
              <button type="button" className="rate good" onClick={() => answer('acertei')} aria-label="Acertei">Acertei<small aria-hidden="true">avança</small></button>
            </div>
          ) : (
            <div className="row center">
              <button type="button" className="btn primary" onClick={() => setFlipped(true)}>Mostrar resposta</button>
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
          <span className="index">{String(i + 1).padStart(2, '0')}</span>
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
          <button type="button" className="icon-btn" onClick={() => setDraft((d) => d.filter((_, j) => j !== i))} aria-label={`Excluir cartão ${i + 1}`}><TrashIcon size={17} /></button>
        </div>
      ))}
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="row">
        <button type="button" className="btn ghost" onClick={() => setDraft((d) => [...d, { pergunta: '', resposta: '' }])} ><PlusIcon size={16} aria-hidden="true" />Adicionar cartão</button>
        <button type="button" className="btn primary" onClick={save}>Salvar cartões</button>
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
