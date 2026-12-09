import { useState } from 'react';
import { CheckIcon, CopyIcon } from '@phosphor-icons/react';

export default function Summary({ text }) {
  const [copied, setCopied] = useState(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied('ok');
    } catch {
      setCopied('fail');
    }
    setTimeout(() => setCopied(null), 2500);
  }

  return (
    <section aria-label="Resumo">
      <div className="section-head">
        <h2>Resumo</h2>
        <button type="button" className="btn ghost small-btn" onClick={copy}>
          {copied === 'ok' ? <CheckIcon size={15} weight="bold" aria-hidden="true" /> : <CopyIcon size={15} aria-hidden="true" />}
          {copied === 'ok' ? 'Copiado!' : 'Copiar resumo'}
        </button>
      </div>
      {copied === 'fail' && <p className="field-error" role="alert">Não foi possível copiar. Selecione o texto e use Ctrl+C.</p>}
      <div className="summary">
        {text.split(/\n+/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}
      </div>
    </section>
  );
}
