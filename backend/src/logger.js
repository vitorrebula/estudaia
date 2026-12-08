// Registro estruturado de erros (RF16). Nunca registra o conteúdo do usuário (RNF08)
// nem a chave da API: só metadados como tipo, código e identificador da requisição.

const FORBIDDEN_KEYS = new Set(['texto', 'text', 'content', 'prompt', 'apiKey', 'key']);

function scrub(meta) {
  const out = {};
  for (const [k, v] of Object.entries(meta || {})) {
    if (FORBIDDEN_KEYS.has(k)) continue;
    out[k] = v;
  }
  return out;
}

export function createLogger(sink = console) {
  const write = (level, event, meta) => {
    const line = JSON.stringify({ ts: new Date().toISOString(), level, event, ...scrub(meta) });
    if (level === 'error') sink.error(line);
    else sink.log(line);
  };
  return {
    info: (event, meta) => write('info', event, meta),
    warn: (event, meta) => write('warn', event, meta),
    error: (event, meta) => write('error', event, meta),
  };
}

export const logger = createLogger();
