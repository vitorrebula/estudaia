export default function ErrorAlert({ error, onRetry, onRetryLocal, onDismiss }) {
  return (
    <div className="panel error-alert" role="alert">
      <p className="error-title">Não foi possível gerar o material</p>
      <p>{error.message}</p>
      {error.requestId && <p className="muted small">Código para suporte: {error.requestId.slice(0, 8)}</p>}
      <div className="row">
        {onRetry && <button type="button" className="primary" onClick={onRetry}>Tentar novamente</button>}
        {onRetryLocal && <button type="button" className="ghost" onClick={onRetryLocal}>Gerar sem IA</button>}
        <button type="button" className="ghost" onClick={onDismiss}>Editar conteúdo</button>
      </div>
    </div>
  );
}
