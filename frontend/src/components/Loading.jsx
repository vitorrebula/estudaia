export default function Loading() {
  return (
    <div className="panel loading" role="status" aria-live="polite">
      <div className="spinner" aria-hidden="true" />
      <div>
        <p className="loading-title">Lendo seu conteúdo e preparando o material…</p>
        <p className="muted">Costuma levar de 5 a 20 segundos. Se o servidor estava parado, a primeira geração pode demorar um pouco mais.</p>
      </div>
    </div>
  );
}
