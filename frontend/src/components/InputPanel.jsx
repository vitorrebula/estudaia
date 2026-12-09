import { useRef, useState } from 'react';
import { FilePdfIcon, LightningIcon, SparkleIcon, TextAlignLeftIcon, UploadSimpleIcon, WarningCircleIcon, ArrowRightIcon } from '@phosphor-icons/react';
import { LIMITS } from '../lib/limits.js';
import { validatePdfFile, validateTextInput } from '../lib/validation.js';
import { EXEMPLOS } from '../data/exemplos.js';

const MODES = [
  { id: 'texto', label: 'Colar texto', Icon: TextAlignLeftIcon },
  { id: 'pdf', label: 'Enviar PDF', Icon: FilePdfIcon },
];

const ENGINES = [
  { id: 'ia', title: 'Com IA (Gemini)', hint: 'Resumo escrito e perguntas elaboradas. Leva alguns segundos.', Icon: SparkleIcon },
  { id: 'local', title: 'Sem IA (instantâneo)', hint: 'Frases-chave do texto e perguntas de completar. Não depende da cota do Google.', Icon: LightningIcon },
];

export default function InputPanel({ onSubmit, loading }) {
  const [mode, setMode] = useState('texto');
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [error, setError] = useState(null);
  const [engine, setEngine] = useState('ia');
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef(null);

  const len = text.trim().length;
  const over = len > LIMITS.MAX_CHARS;
  const fill = Math.min(1, len / LIMITS.MAX_CHARS);

  function submit(e) {
    e.preventDefault();
    if (loading) return;
    const problem = mode === 'texto' ? validateTextInput(text) : validatePdfFile(file);
    setError(problem);
    if (problem) return;
    onSubmit(mode === 'texto' ? { kind: 'texto', texto: text, modo: engine } : { kind: 'pdf', file, modo: engine });
  }

  function takeFile(f) {
    setFile(f);
    setError(f ? validatePdfFile(f) : null);
  }

  function onDrop(e) {
    e.preventDefault();
    setDragging(false);
    if (loading) return;
    const f = e.dataTransfer?.files?.[0];
    if (f) takeFile(f);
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
        {MODES.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mode === id}
            className={mode === id ? 'active' : ''}
            onClick={() => { setMode(id); setError(null); }}
            disabled={loading}
          >
            <Icon size={16} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {mode === 'texto' ? (
        <div className="field">
          <div className="field-label">
            <label htmlFor="texto">Conteúdo de estudo</label>
            <span id="contador" className={`counter mono small ${over ? 'over' : ''}`}>
              {len.toLocaleString('pt-BR')} / {LIMITS.MAX_CHARS.toLocaleString('pt-BR')} caracteres
            </span>
          </div>
          <textarea
            id="texto"
            value={text}
            onChange={(e) => { setText(e.target.value); if (error) setError(null); }}
            placeholder="Cole aqui o texto da aula, um capítulo da apostila ou suas anotações…"
            rows={11}
            disabled={loading}
            aria-describedby="contador"
            aria-invalid={Boolean(error) || over}
          />
          <div className={`meter ${over ? 'over' : ''}`} aria-hidden="true">
            <span style={{ transform: `scaleX(${fill})` }} />
          </div>
          <div className="field-foot">
            <span>Mínimo de {LIMITS.MIN_CHARS} caracteres.</span>
            <label className="examples">
              <span>Sem material à mão?</span>
              <select value="" onChange={(e) => useExample(e.target.value)} disabled={loading} aria-label="Usar um texto de exemplo">
                <option value="">Usar um texto de exemplo</option>
                {EXEMPLOS.map((x) => (
                  <option key={x.id} value={x.id}>{x.titulo}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
      ) : (
        <div className="field">
          <div className="field-label">
            <label htmlFor="arquivo">Arquivo PDF</label>
            <span className="muted small">até {LIMITS.MAX_PDF_BYTES / 1048576} MB</span>
          </div>
          <div
            className={`dropzone ${file ? 'has-file' : ''} ${dragging ? 'dragging' : ''}`}
            onClick={() => !loading && fileInput.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
          >
            <input
              ref={fileInput}
              id="arquivo"
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => takeFile(e.target.files?.[0] || null)}
              disabled={loading}
              onClick={(e) => e.stopPropagation()}
            />
            {file ? (
              <>
                <FilePdfIcon className="drop-icon" size={30} aria-hidden="true" />
                <p className="file-chip"><strong>{file.name}</strong><span className="muted mono">{(file.size / 1024).toFixed(0)} KB</span></p>
                <small>Clique para trocar o arquivo.</small>
              </>
            ) : (
              <>
                <UploadSimpleIcon className="drop-icon" size={30} aria-hidden="true" />
                <p>Arraste um PDF para cá ou <u>clique para escolher</u>.</p>
                <small>Precisa ter texto selecionável. PDFs digitalizados (fotos de páginas) não são suportados.</small>
              </>
            )}
          </div>
        </div>
      )}

      {error && (
        <p className="field-error" role="alert"><WarningCircleIcon size={18} className="icon" aria-hidden="true" />{error}</p>
      )}

      <fieldset className="engine" disabled={loading}>
        <legend>Como gerar</legend>
        {ENGINES.map(({ id, title, hint, Icon }) => (
          <label key={id} className={engine === id ? 'active' : ''}>
            <input type="radio" name="engine" value={id} checked={engine === id} onChange={() => setEngine(id)} />
            <span className="engine-icon" aria-hidden="true"><Icon size={17} weight={engine === id ? 'fill' : 'regular'} /></span>
            <strong>{title}</strong>
            <small>{hint}</small>
          </label>
        ))}
      </fieldset>

      <button type="submit" className="btn primary btn-lg" disabled={loading}>
        {loading ? 'Gerando…' : 'Gerar material de estudo'}
        {!loading && <ArrowRightIcon size={18} weight="bold" aria-hidden="true" />}
      </button>
    </form>
  );
}
