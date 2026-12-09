import { SparkleIcon } from '@phosphor-icons/react';

export default function Loading() {
  return (
    <div className="loading-wrap">
      <div className="loading-head" role="status" aria-live="polite">
        <span className="pulse-ring" aria-hidden="true"><SparkleIcon size={18} weight="fill" /></span>
        <div>
          <p className="loading-title">Lendo seu conteúdo e preparando o material…</p>
          <p className="muted small">Costuma levar de 5 a 20 segundos. Se o servidor estava parado, a primeira geração pode demorar um pouco mais.</p>
        </div>
      </div>
      <div className="panel skeleton" aria-hidden="true">
        <div className="sk-tabs"><span className="sk" /><span className="sk" /><span className="sk" /></div>
        <span className="sk w40" />
        <span className="sk w90" />
        <span className="sk w85" />
        <span className="sk w75" />
        <span className="sk w90" />
        <span className="sk w60" />
      </div>
    </div>
  );
}
