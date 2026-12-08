import { useRef, useState } from 'react';
import InputPanel from './components/InputPanel.jsx';
import Loading from './components/Loading.jsx';
import ErrorAlert from './components/ErrorAlert.jsx';
import Results from './components/Results.jsx';
import { generateFromPdf, generateFromText } from './lib/api.js';

export default function App({ api = { generateFromPdf, generateFromText } }) {
  const [status, setStatus] = useState('idle'); // idle | loading | done | error
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [inputKey, setInputKey] = useState(0);
  const lastRequest = useRef(null);
  const busy = useRef(false); // trava síncrona contra clique duplo (RF10)

  async function run(request) {
    if (busy.current) return;
    busy.current = true;
    lastRequest.current = request;
    setStatus('loading');
    setError(null);
    setResult(null);
    try {
      const data = request.kind === 'pdf' ? await api.generateFromPdf(request.file) : await api.generateFromText(request.texto);
      setResult(data);
      setStatus('done');
    } catch (err) {
      setError({ message: err.message || 'Erro inesperado. Tente novamente.', requestId: err.requestId, code: err.code });
      setStatus('error');
    } finally {
      busy.current = false;
    }
  }

  function reset() {
    setResult(null);
    setError(null);
    setStatus('idle');
    setInputKey((k) => k + 1); // limpa o formulário sem recarregar a página (RF15)
  }

  const retryable = error && !['TEXTO_VAZIO', 'TEXTO_CURTO', 'TEXTO_LONGO', 'ARQUIVO_NAO_PDF', 'PDF_SEM_TEXTO', 'PDF_CORROMPIDO', 'PDF_GRANDE', 'TIPO_INVALIDO'].includes(error.code);

  return (
    <div className="app">
      <header className="site-header">
        <div className="brand">
          <span className="logo" aria-hidden="true">E</span>
          <span>EstudaIA</span>
        </div>
        <p className="tagline">Resumo, flashcards e quiz a partir do seu material</p>
      </header>

      <main>
        {status !== 'done' && (
          <>
            <section className="intro">
              <h1>Transforme seu material em revisão.</h1>
              <p>Cole um texto ou envie um PDF. Em segundos você recebe um resumo, flashcards e um quiz com gabarito, tudo gerado a partir do seu próprio conteúdo.</p>
            </section>
            <div hidden={status === 'loading'}>
              <InputPanel key={inputKey} onSubmit={run} loading={status === 'loading'} />
            </div>
          </>
        )}
        {status === 'loading' && <Loading />}
        {status === 'error' && (
          <ErrorAlert
            error={error}
            onRetry={retryable ? () => run(lastRequest.current) : null}
            onDismiss={() => setStatus('idle')}
          />
        )}
        {status === 'done' && result && <Results result={result} onReset={reset} />}
      </main>

      <footer className="site-footer">
        <p>Seu conteúdo é processado só em memória e não fica salvo. Projeto acadêmico · PUC Minas · 2026</p>
      </footer>
    </div>
  );
}
