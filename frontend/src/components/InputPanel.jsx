import { useRef, useState } from 'react';
import { LIMITS } from '../lib/limits.js';
import { validatePdfFile, validateTextInput } from '../lib/validation.js';
import { EXEMPLOS } from '../data/exemplos.js';

const MODES = [
  { id: 'texto', label: 'Colar texto' },
  { id: 'pdf', label: 'Enviar PDF' },
];

export default function InputPanel({ onSubmit, loading }) {
  const [mode, setMode] = useState('texto');
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [error, setError] = useState(null);
  const [engine, setEngine] = useState('ia');
  const fileInput = useRef(null);

  const len = text.trim().length;
  const over = len > LIMITS.MAX_CHARS;

  function submit(e) {
    e.preventDefault();
    if (loading) return;
    const problem = mode === 'texto' ? validateTextInput(text) : validatePdfFile(file);
    setError(problem);
    if (problem) return;
    onSubmit(mode === 'texto' ? { kind: 'texto', texto: text, modo: engine } : { kind: 'pdf', file, modo: engine });
  }

  function pickFile(e) {
    const f = e.target.files?.[0] || null;
    setFile(f);
    setError(f ? validatePdfFile(f) : null);
  }

  function useExample(id) {
    const ex = EXEMPLOS.find((x) => x.id === id);
    if (!ex) return;
    setMode('texto');
    setText(ex.texto);
    setError(null);
  }

  return (
    <form className="panel input-panel" onSubmit={submit} noValidate aria-busy={loading}>
      <div className="segmented" role="tablist" aria-label="Como enviar o conteúdo">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={mode === m.id}
            className={mode === m.id ? 'active' : ''}
            onClick={() => { setMode(m.id); setError(null); }}
            disabled={loading}
          >
            {m.label}
          </button>
        ))}
      </div>

      {mode === 'texto' ? (
        <div className="field">
          <label htmlFor="texto">Conteúdo de estudo</label>
          <textarea
            id="texto"
            value={text}
            onChange={(e) => { setText(e.target.value); if (error) setError(null); }}
            placeholder="Cole aqui o texto da aula, um capítulo da apostila ou suas anotações…"
            rows={12}
            disabled={loading}
            aria-describedby="contador"
            aria-invalid={Boolean(error) || over}
          />
          <div className="field-foot">
            <label className="examples">
              <span>Sem material à mão?</span>
              <select value="" onChange={(e) => useExample(e.target.value)} disabled={loading} aria-label="Usar um texto de exemplo">
                <option value="">Usar um texto de exemplo</option>
                {EXEMPLOS.map((x) => (
                  <option key={x.id} value={x.id}>{x.titulo}</option>
                ))}
              </select>
            </label>
            <span id="contador" className={`counter ${over ? 'over' : ''}`}>
              {len.toLocaleString('pt-BR')} / {LIMITS.MAX_CHARS.toLocaleString('pt-BR')} caracteres
            </span>
          </div>
        </div>
      ) : (
        <div className="field">
          <label htmlFor="arquivo">Arquivo PDF</label>
          <div className={`dropzone ${file ? 'has-file' : ''}`} onClick={() => !loading && fileInput.current?.click()}>
            <input
              ref={fileInput}
              id="arquivo"
              type="file"
              accept="application/pdf,.pdf"
              onChange={pickFile}
              disabled={loading}
              onClick={(e) => e.stopPropagation()}
            />
            {file ? (
              <p><strong>{file.name}</strong> · {(file.size / 1024).toFixed(0)} KB</p>
            ) : (
              <p>Escolha um PDF com texto selecionável (até {LIMITS.MAX_PDF_BYTES / 1048576} MB).</p>
            )}
            <small>PDFs digitalizados (fotos de páginas) não são suportados.</small>
          </div>
        </div>
      )}

      {error && (
        <p className="field-error" role="alert">{error}</p>
      )}

      <fieldset className="engine" disabled={loading}>
        <legend>Como gerar</legend>
        <label className={engine === 'ia' ? 'active' : ''}>
          <input type="radio" name="engine" value="ia" checked={engine === 'ia'} onChange={() => setEngine('ia')} />
          <span><strong>Com IA (Gemini)</strong><small>Resumo escrito e perguntas elaboradas. Leva alguns segundos.</small></span>
        </label>
        <label className={engine === 'local' ? 'active' : ''}>
          <input type="radio" name="engine" value="local" checked={engine === 'local'} onChange={() => setEngine('local')} />
          <span><strong>Sem IA (instantâneo)</strong><small>Frases mais importantes do texto e perguntas de completar. Não depende da cota do Google.</small></span>
        </label>
      </fieldset>

      <button type="submit" className="primary" disabled={loading}>
        {loading ? 'Gerando…' : 'Gerar material de estudo'}
      </button>
    </form>
  );
}
