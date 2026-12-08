import { useEffect, useState } from 'react';

export default function Flashcards({ cards }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = cards[index];
  const first = index === 0;
  const last = index === cards.length - 1;

  const go = (delta) => {
    setIndex((i) => Math.min(cards.length - 1, Math.max(0, i + delta)));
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
    <section aria-label="Flashcards">
      <div className="section-head">
        <h2>Flashcards</h2>
        <span className="muted" aria-live="polite">Cartão {index + 1} de {cards.length}</span>
      </div>
      <button
        type="button"
        className={`flashcard ${flipped ? 'flipped' : ''}`}
        onClick={() => setFlipped((f) => !f)}
        aria-label={flipped ? 'Resposta. Clique para ver a pergunta' : 'Pergunta. Clique para ver a resposta'}
      >
        <span className="flashcard-side">{flipped ? 'Resposta' : 'Pergunta'}</span>
        <span className="flashcard-text">{flipped ? card.resposta : card.pergunta}</span>
        <span className="flashcard-hint">{flipped ? 'Clique para voltar à pergunta' : 'Clique para virar'}</span>
      </button>
      <div className="row center">
        <button type="button" className="ghost" onClick={() => go(-1)} disabled={first}>← Anterior</button>
        <button type="button" className="ghost" onClick={() => setFlipped((f) => !f)}>Virar</button>
        <button type="button" className="ghost" onClick={() => go(1)} disabled={last}>Próximo →</button>
      </div>
    </section>
  );
}
