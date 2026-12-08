import { useState } from 'react';
import Summary from './Summary.jsx';
import Flashcards from './Flashcards.jsx';
import Quiz from './Quiz.jsx';
import { downloadText, toMarkdown } from '../lib/markdown.js';

const TABS = [
  { id: 'resumo', label: 'Resumo' },
  { id: 'flashcards', label: 'Flashcards' },
  { id: 'quiz', label: 'Quiz' },
];

export default function Results({ result, onReset }) {
  const [tab, setTab] = useState('resumo');

  return (
    <div className="panel results">
      <div className="results-top">
        <div className="tabs" role="tablist" aria-label="Material gerado">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`painel-${t.id}`}
              className={tab === t.id ? 'active' : ''}
              onClick={() => setTab(t.id)}
            >
              {t.label}
              {t.id === 'flashcards' && <span className="count">{result.flashcards.length}</span>}
              {t.id === 'quiz' && <span className="count">{result.quiz.length}</span>}
            </button>
          ))}
        </div>
        <div className="row">
          <button type="button" className="ghost" onClick={() => downloadText('estudaia-material.md', toMarkdown(result))}>
            Exportar .md
          </button>
          <button type="button" className="primary" onClick={onReset}>Novo estudo</button>
        </div>
      </div>

      <p className="ai-notice">
        Conteúdo gerado por IA (Gemini) a partir do seu texto. Pode conter erros: confira com o material original.
      </p>

      <div role="tabpanel" id={`painel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'resumo' && <Summary text={result.resumo} />}
        {tab === 'flashcards' && <Flashcards cards={result.flashcards} />}
        {tab === 'quiz' && <Quiz questions={result.quiz} />}
      </div>
    </div>
  );
}
