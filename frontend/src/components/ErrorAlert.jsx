import { WarningCircleIcon } from '@phosphor-icons/react';

export default function ErrorAlert({ error, onRetry, onRetryLocal, onDismiss }) {
  return (
    <div className="panel error-alert" role="alert">
      <span className="err-icon" aria-hidden="true"><WarningCircleIcon size={20} weight="bold" /></span>
      <p className="error-title">Não foi possível gerar o material</p>
      <p className="muted">{error.message}</p>
      {error.requestId && <p className="muted small">Código para suporte: <span className="mono">{error.requestId.slice(0, 8)}</span></p>}
      <div className="row">
        {onRetry && <button type="button" className="btn primary" onClick={onRetry}>Tentar novamente</button>}
        {onRetryLocal && <button type="button" className="btn ghost" onClick={onRetryLocal}>Gerar sem IA</button>}
        <button type="button" className="btn quiet" onClick={onDismiss}>Editar conteúdo</button>
      </div>
    </div>
  );
}
