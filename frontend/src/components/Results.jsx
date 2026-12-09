import { useState } from 'react';
import { ArticleIcon, CardsIcon, DownloadSimpleIcon, InfoIcon, ListChecksIcon, PlusIcon, SparkleIcon, LightningIcon, WarningIcon } from '@phosphor-icons/react';
import Summary from './Summary.jsx';
import Flashcards from './Flashcards.jsx';
import Quiz from './Quiz.jsx';
import { downloadText, toMarkdown } from '../lib/markdown.js';

const TABS = [
  { id: 'resumo', label: 'Resumo', Icon: ArticleIcon },
  { id: 'flashcards', label: 'Flashcards', Icon: CardsIcon },
  { id: 'quiz', label: 'Quiz', Icon: ListChecksIcon },
];

const fmtDate = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

function OriginNotice({ study, onRetryAi }) {
  if (study.origem !== 'local') {
    return (
      <div className="ai-notice">
        <InfoIcon size={18} className="icon" aria-hidden="true" />
        <p>Conteúdo gerado por IA (Gemini) a partir do seu texto. Pode conter erros: confira com o material original.</p>
      </div>
    );
  }
  const fallback = study.motivo && study.motivo !== 'escolha';
  return (
    <div className={`ai-notice ${fallback ? 'fallback' : ''}`} role={fallback ? 'status' : undefined}>
      {fallback ? <WarningIcon size={18} className="icon" aria-hidden="true" /> : <InfoIcon size={18} className="icon" aria-hidden="true" />}
      <div>
        {fallback ? (
          <p>
            <strong>A IA não estava disponível agora</strong> (o EstudaIA usa o plano gratuito da API do Google Gemini, que tem limite de uso diário), então geramos este material <strong>sem IA</strong>.
          </p>
        ) : (
          <p><strong>Gerado sem IA</strong>, pelo algoritmo do EstudaIA.</p>
        )}
        <p>O resumo reúne as frases mais importantes do seu texto e as perguntas pedem para completar termos-chave. É mais simples que o material da IA, mas fiel ao texto.</p>
        {onRetryAi && (
          <button type="button" className="btn ghost small-btn" onClick={onRetryAi}>
            <SparkleIcon size={14} aria-hidden="true" />Tentar gerar com IA
          </button>
        )}
      </div>
    </div>
  );
}

export default function Results({ study, onChange, onReset, onRetryAi }) {
  const [tab, setTab] = useState('resumo');
  const local = study.origem === 'local';
  const mastered = study.srs ? study.srs.boxes.filter((b) => b >= 3).length : 0;
  const counts = { flashcards: study.flashcards.length, quiz: study.quiz.length };

  return (
    <div className="results-layout">
      <aside className="results-side">
        <div className="study-head">
          <span className={`chip ${local ? 'local' : ''}`}>
            {local ? <LightningIcon size={12} weight="fill" aria-hidden="true" /> : <SparkleIcon size={12} weight="fill" aria-hidden="true" />}
            {local ? 'sem IA' : 'com IA'}
          </span>
          <h1>{study.titulo}</h1>
          {study.criadoEm && <p className="muted small">{fmtDate(study.criadoEm)}</p>}
        </div>

        <div className="tabs" role="tablist" aria-label="Material gerado">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-selected={tab === id}
              aria-controls={`painel-${id}`}
              className={tab === id ? 'active' : ''}
              onClick={() => setTab(id)}
            >
              <Icon size={18} className="icon" weight={tab === id ? 'fill' : 'regular'} aria-hidden="true" />
              {label}
              {counts[id] != null && <span className="count">{counts[id]}</span>}
            </button>
          ))}
        </div>

        <div className="side-actions">
          <button type="button" className="btn primary" onClick={onReset}>
            <PlusIcon size={16} weight="bold" aria-hidden="true" />Novo estudo
          </button>
          <button type="button" className="btn ghost" onClick={() => downloadText('estudaia-material.md', toMarkdown(study))}>
            <DownloadSimpleIcon size={16} aria-hidden="true" />Exportar .md
          </button>
        </div>

        <div className="stats" aria-label="Seu progresso">
          <div className="stat"><b>{mastered}<span className="muted">/{counts.flashcards}</span></b><span>cartões dominados</span></div>
          <div className="stat"><b>{study.melhorNota != null ? `${study.melhorNota}%` : <small className="muted">sem nota</small>}</b><span>melhor nota no quiz</span></div>
        </div>
      </aside>

      <div className="results-main">
        <div className="panel content-panel" key={tab}>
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
      </div>
    </div>
  );
}
