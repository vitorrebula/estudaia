// Configuração central lida das variáveis de ambiente.
// A chave do Gemini existe somente aqui no servidor (RNF01).

export const LIMITS = Object.freeze({
  MIN_CHARS: 200, // abaixo disso não há conteúdo suficiente para estudar
  MAX_CHARS: 20000, // controla consumo da camada gratuita (RNF07)
  MAX_PDF_BYTES: 4 * 1024 * 1024, // limite de corpo das funções serverless da Vercel é 4,5 MB
  MIN_PDF_TEXT_CHARS: 50, // menos que isso = PDF digitalizado / sem texto (RF12)
});

function int(value, fallback) {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function loadConfig(env = process.env) {
  return {
    geminiApiKey: env.GEMINI_API_KEY || '',
    geminiModel: env.GEMINI_MODEL || 'gemini-3.6-flash',
    // modelos de reserva, usados quando o principal esgota a cota gratuita ou fica indisponível
    geminiFallbackModels: (env.GEMINI_FALLBACK_MODELS ?? 'gemini-3.5-flash-lite,gemini-3.1-flash-lite')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    thinkingLevel: env.GEMINI_THINKING_LEVEL || 'minimal',
    aiTimeoutMs: int(env.AI_TIMEOUT_MS, 45000),
    localFallback: env.LOCAL_FALLBACK !== '0', // usa o modo sem IA quando a IA falha
    allowedOrigins: (env.ALLOWED_ORIGINS || 'http://localhost:5173')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    rateLimit: {
      windowMs: int(env.RATE_LIMIT_WINDOW_MS, 10 * 60 * 1000),
      max: int(env.RATE_LIMIT_MAX, 10),
    },
  };
}
