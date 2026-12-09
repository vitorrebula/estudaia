import { useMemo, useRef, useState } from 'react';
import InputPanel from './components/InputPanel.jsx';
import Loading from './components/Loading.jsx';
import ErrorAlert from './components/ErrorAlert.jsx';
import Results from './components/Results.jsx';
import HistoryList from './components/HistoryList.jsx';
import { generateFromPdf, generateFromText } from './lib/api.js';
import { createHistory, makeTitle, newId } from './lib/history.js';

const NOT_RETRYABLE = ['TEXTO_VAZIO', 'TEXTO_CURTO', 'TEXTO_LONGO', 'ARQUIVO_NAO_PDF', 'PDF_SEM_TEXTO', 'PDF_CORROMPIDO', 'PDF_GRANDE', 'TIPO_INVALIDO', 'SEM_IA_INSUFICIENTE'];

export default function App({ api = { generateFromPdf, generateFromText }, storage }) {
  const history = useMemo(() => createHistory(storage), [storage]);
  const [status, setStatus] = useState('idle'); // idle | loading | done | error
  const [study, setStudy] = useState(null);
  const [error, setError] = useState(null);
  const [items, setItems] = useState(() => history.list());
  const [inputKey, setInputKey] = useState(0);
  const lastRequest = useRef(null);
  const busy = useRef(false); // trava síncrona contra clique duplo (RF10)

  const persist = (s) => {
    history.save(s);
    setItems(history.list());
  };

  async function run(request) {
    if (busy.current) return;
    busy.current = true;
    lastRequest.current = request;
    setStatus('loading');
    setError(null);
    try {
      const data = request.kind === 'pdf' ? await api.generateFromPdf(request.file, request.modo) : await api.generateFromText(request.texto, request.modo);
      const s = {
        id: newId(),
        titulo: makeTitle(request),
        criadoEm: new Date().toISOString(),
        origem: data.meta?.origem || 'ia',
        motivo: data.meta?.motivo || null,
        resumo: data.resumo,
        flashcards: data.flashcards,
        quiz: data.quiz,
        srs: null,
        melhorNota: null,
      };
      setStudy(s);
      persist(s);
      setStatus('done');
    } catch (err) {
      setError({ message: err.message || 'Erro inesperado. Tente novamente.', requestId: err.requestId, code: err.code });
      setStatus('error');
    } finally {
      busy.current = false;
    }
  }

  function update(patch) {
    setStudy((prev) => {
      const next = { ...prev, ...patch };
      persist(next);
      return next;
    });
  }

  function open(id) {
    const s = history.list().find((x) => x.id === id);
    if (!s) return;
    setStudy(s);
    setError(null);
    setStatus('done');
  }

  function reset() {
    setStudy(null);
    setError(null);
    setStatus('idle');
    setInputKey((k) => k + 1); // limpa o formulário sem recarregar a página (RF15)
  }

  const retryable = error && !NOT_RETRYABLE.includes(error.code);
  const canRetryAi = study?.origem === 'local' && lastRequest.current && study.titulo === makeTitle(lastRequest.current);

  return (
    <div className="app">
      <header className="topbar">
        <div className="shell">
          <button type="button" className="brand" onClick={reset} aria-label="EstudaIA, voltar ao início">
            <span className="logo" aria-hidden="true">E</span>
            <span>EstudaIA</span>
          </button>
        </div>
      </header>

      <main className="shell">
        {status === 'loading' && <Loading />}

        {status !== 'done' && (
          <div className="home" hidden={status === 'loading'}>
            <section className="home-intro">
              <h1>Transforme seu material em revisão.</h1>
              <p>Cole um texto ou envie um PDF. Você recebe um resumo, flashcards e um quiz com gabarito, tudo gerado a partir do seu próprio conteúdo, com IA ou sem IA.</p>
            </section>

            <div className="home-panel">
              {status === 'error' && (
                <ErrorAlert
                  error={error}
                  onRetry={retryable ? () => run(lastRequest.current) : null}
                  onRetryLocal={lastRequest.current?.modo !== 'local' && retryable ? () => run({ ...lastRequest.current, modo: 'local' }) : null}
                  onDismiss={() => setStatus('idle')}
                />
              )}
              <InputPanel key={inputKey} onSubmit={run} loading={status === 'loading'} />
            </div>

            <aside className="home-aside">
              {!(status === 'idle' && items.length > 0) && (
              <ol className="steps" aria-label="Como funciona">
                <li><span className="num">01</span><strong>Traga o conteúdo</strong><span>Texto da aula, capítulo da apostila ou um PDF com texto selecionável.</span></li>
                <li><span className="num">02</span><strong>Escolha como gerar</strong><span>Com IA para um material mais elaborado, ou sem IA para um resultado instantâneo.</span></li>
                <li><span className="num">03</span><strong>Revise e se teste</strong><span>Flashcards com repetição espaçada e quiz com modo prova cronometrado.</span></li>
              </ol>
              )}
              {status === 'idle' && (
                <HistoryList
                  items={items}
                  onOpen={open}
                  onRemove={(id) => { history.remove(id); setItems(history.list()); }}
                  onClear={() => { history.clear(); setItems([]); }}
                />
              )}
            </aside>
          </div>
        )}

        {status === 'done' && study && (
          <Results
            key={study.id}
            study={study}
            onChange={update}
            onReset={reset}
            onRetryAi={canRetryAi ? () => run({ ...lastRequest.current, modo: 'ia' }) : null}
          />
        )}
      </main>

      <footer className="site-footer">
        <div className="shell">
          <p>Seu conteúdo é processado só em memória e não fica salvo no servidor. O histórico fica apenas neste navegador. Projeto acadêmico · PUC Minas · 2026</p>
        </div>
      </footer>
    </div>
  );
}
