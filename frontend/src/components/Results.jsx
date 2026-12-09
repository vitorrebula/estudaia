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

function OriginNotice({ study, onRetryAi }) {
  if (study.origem !== 'local') {
    return <p className="ai-notice">Conteúdo gerado por IA (Gemini) a partir do seu texto. Pode conter erros: confira com o material original.</p>;
  }
  const fallback = study.motivo && study.motivo !== 'escolha';
  return (
    <div className={`ai-notice ${fallback ? 'fallback' : ''}`} role={fallback ? 'status' : undefined}>
      {fallback ? (
        <p>
          <strong>A IA não estava disponível agora</strong> (o EstudaIA usa o plano gratuito da API do Google Gemini, que tem limite de uso diário), então geramos este material <strong>sem IA</strong>.
        </p>
      ) : (
        <p><strong>Gerado sem IA</strong>, pelo algoritmo do EstudaIA.</p>
      )}
      <p>O resumo reúne as frases mais importantes do seu texto e as perguntas pedem para completar termos-chave. É mais simples que o material da IA, mas fiel ao texto.</p>
      {onRetryAi && <button type="button" className="ghost small-btn" onClick={onRetryAi}>Tentar gerar com IA</button>}
    </div>
  );
}

export default function Results({ study, onChange, onReset, onRetryAi }) {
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
              {t.id === 'flashcards' && <span className="count">{study.flashcards.length}</span>}
              {t.id === 'quiz' && <span className="count">{study.quiz.length}</span>}
            </button>
          ))}
        </div>
        <div className="row">
          <button type="button" className="ghost" onClick={() => downloadText('estudaia-material.md', toMarkdown(study))}>
            Exportar .md
          </button>
          <button type="button" className="primary" onClick={onReset}>Novo estudo</button>
        </div>
      </div>

      <OriginNotice study={study} onRetryAi={onRetryAi} />

      <div role="tabpanel" id={`painel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'resumo' && <Summary text={study.resumo} />}
        {tab === 'flashcards' && (
          <Flashcards
            key={study.flashcards.length + study.flashcards.map((c) => c.pergunta).join('|')}
            cards={study.flashcards}
            srs={study.srs}
            onSrsChange={(srs) => onChange({ srs })}
            onCardsChange={(flashcards) => onChange({ flashcards, srs: null })}
          />
        )}
        {tab === 'quiz' && (
          <Quiz
            questions={study.quiz}
            onFinish={(percent) => onChange({ melhorNota: Math.max(percent, study.melhorNota ?? 0) })}
          />
        )}
      </div>
    </div>
  );
}
