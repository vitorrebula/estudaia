import { CaretRightIcon, FileTextIcon, XIcon } from '@phosphor-icons/react';

const fmt = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export default function HistoryList({ items, onOpen, onRemove, onClear }) {
  if (!items.length) return null;
  return (
    <section className="history" aria-labelledby="hist-title">
      <div className="section-head">
        <h2 id="hist-title">Seus estudos recentes</h2>
        <button type="button" className="link" onClick={onClear}>Apagar histórico</button>
      </div>
      <p className="muted small">Salvos só neste navegador. Reabrir um estudo não gasta a cota da IA.</p>
      <ul>
        {items.map((s) => {
          const mastered = s.srs ? s.srs.boxes.filter((b) => b >= 3).length : 0;
          return (
            <li key={s.id}>
              <button type="button" className="history-open" onClick={() => onOpen(s.id)}>
                <span className="history-title">{s.titulo}</span>
                <FileTextIcon className="h-icon" size={20} aria-hidden="true" />
                <span className="history-meta">
                  {fmt(s.criadoEm)} · {s.origem === 'local' ? 'sem IA' : 'com IA'} · {s.flashcards.length} flashcards
                  {mastered > 0 && ` · ${mastered} dominados`}
                  {s.melhorNota != null && ` · melhor nota ${s.melhorNota}%`}
                </span>
                <CaretRightIcon className="go" size={16} aria-hidden="true" />
              </button>
              <button type="button" className="icon-btn" onClick={() => onRemove(s.id)} aria-label={`Excluir ${s.titulo}`}>
                <XIcon size={16} />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
