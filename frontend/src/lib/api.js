// Comunicação com o backend. O front-end nunca fala direto com o Gemini (RF04, RNF01).
const BASE = import.meta.env.VITE_API_URL || '';
const CLIENT_TIMEOUT_MS = 70000;

export const FREE_TIER_NOTE =
  'O EstudaIA usa o plano gratuito da API do Google Gemini e a hospedagem gratuita da Vercel, que têm limites de uso e podem ficar lentos ou instáveis em horários de pico.';

export class ApiError extends Error {
  constructor(message, code, requestId) {
    super(message);
    this.code = code;
    this.requestId = requestId;
  }
}

async function call(path, init) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
  let res;
  try {
    res = await fetch(`${BASE}${path}`, { ...init, signal: controller.signal });
  } catch (err) {
    if (err?.name === 'AbortError')
      throw new ApiError(`A IA não respondeu a tempo. ${FREE_TIER_NOTE} Aguarde um pouco e tente novamente.`, 'TEMPO_ESGOTADO');
    throw new ApiError('Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.', 'SEM_CONEXAO');
  } finally {
    clearTimeout(timer);
  }
  let body = null;
  try {
    body = await res.json();
  } catch {
    /* corpo vazio ou não-JSON */
  }
  if (!res.ok) {
    const e = body?.erro;
    // Sem corpo JSON em 502/503/504: a função serverless estourou o tempo ou a IA não respondeu.
    if (!e && [502, 503, 504].includes(res.status))
      throw new ApiError(`O serviço de IA não respondeu. ${FREE_TIER_NOTE} Aguarde um pouco e tente novamente.`, `HTTP_${res.status}`);
    throw new ApiError(
      e?.mensagem || 'Ocorreu um erro ao processar seu conteúdo. Tente novamente.',
      e?.codigo || `HTTP_${res.status}`,
      e?.requestId,
    );
  }
  if (!body || !body.resumo || !Array.isArray(body.flashcards) || !Array.isArray(body.quiz))
    throw new ApiError('Recebemos uma resposta incompleta do servidor. Tente novamente.', 'RESPOSTA_INCOMPLETA');
  return body;
}

// modo: 'ia' (Gemini, com reserva automática sem IA) ou 'local' (algoritmo sem IA, instantâneo)
export function generateFromText(texto, modo = 'ia') {
  return call('/api/gerar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texto, modo }),
  });
}

export function generateFromPdf(file, modo = 'ia') {
  const form = new FormData();
  form.append('modo', modo); // antes do arquivo, para o backend já saber o modo ao aplicar o limite
  form.append('arquivo', file);
  return call('/api/gerar/pdf', { method: 'POST', body: form });
}
