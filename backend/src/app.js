import { randomUUID } from 'node:crypto';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { rateLimit } from 'express-rate-limit';
import { LIMITS, loadConfig } from './config.js';
import { AppError, Errors } from './errors.js';
import { logger as defaultLogger } from './logger.js';
import { validateText } from './validation/input.js';
import { extractPdfText } from './pdf/extract.js';
import { createGeminiClient } from './ai/gemini.js';
import { createFallbackClient } from './ai/fallback.js';
import { createStudyService } from './services/studyService.js';

// Mesma origem (front e API servidos pelo mesmo domínio, como na Vercel) não é requisição cross-origin.
function isSameOrigin(origin, req) {
  try {
    const host = req.get('x-forwarded-host') || req.get('host');
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

// Monta a aplicação. Dependências injetáveis permitem testar com um "Gemini" simulado.
export function createApp({ config = loadConfig(), aiClient, logger = defaultLogger, limits = LIMITS } = {}) {
  const ai =
    aiClient ||
    createFallbackClient(
      [config.geminiModel, ...config.geminiFallbackModels].map((model) =>
        createGeminiClient({ apiKey: config.geminiApiKey, model, timeoutMs: config.aiTimeoutMs, thinkingLevel: config.thinkingLevel }),
      ),
      { logger },
    );
  const service = createStudyService({ aiClient: ai, logger, localFallback: config.localFallback });
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1); // IP real atrás do proxy da Vercel, usado pelo limitador

  app.use((req, res, next) => {
    req.id = randomUUID();
    res.setHeader('X-Request-Id', req.id);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // CORS explícito: só a origem do front-end (RNF09). Origem desconhecida é recusada no servidor também.
  app.use((req, res, next) => {
    const origin = req.get('origin');
    if (origin && !config.allowedOrigins.includes(origin) && !isSameOrigin(origin, req)) {
      logger.warn('cors_bloqueado', { requestId: req.id, origin });
      return res.status(403).json({ erro: { codigo: 'ORIGEM_NAO_PERMITIDA', mensagem: 'Origem não permitida.', requestId: req.id } });
    }
    next();
  });
  app.use(cors({ origin: config.allowedOrigins, methods: ['GET', 'POST'], allowedHeaders: ['Content-Type'], maxAge: 600 }));

  app.get('/api/health', (req, res) => res.json({ status: 'ok', iaConfigurada: Boolean(config.geminiApiKey) || Boolean(aiClient) }));

  // Limite de requisições por IP nos endpoints de IA (RNF02)
  const limiter = rateLimit({
    windowMs: config.rateLimit.windowMs,
    limit: config.rateLimit.max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res, next) => next(Errors.rateLimited(Math.ceil(config.rateLimit.windowMs / 60000))),
  });

  // O modo sem IA não gasta cota, então tem um limite próprio e mais folgado (só contra abuso).
  const localLimiter = rateLimit({
    windowMs: config.rateLimit.windowMs,
    limit: config.rateLimit.max * 6,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res, next) => next(Errors.rateLimited(Math.ceil(config.rateLimit.windowMs / 60000))),
  });
  const byMode = (req, res, next) => (req.body?.modo === 'local' ? localLimiter : limiter)(req, res, next);

  const upload = multer({
    storage: multer.memoryStorage(), // o PDF fica só em memória (RNF08)
    limits: { fileSize: limits.MAX_PDF_BYTES, files: 1, fields: 5 },
  });

  const respond = async (req, res, text) => {
    const modo = req.body?.modo === 'local' ? 'local' : 'ia';
    const out = modo === 'local' ? service.generateLocal(text) : await service.generate(text, { clientKey: req.ip, requestId: req.id });
    res.json({ ...out, meta: { ...out.meta, requestId: req.id } });
  };

  app.post('/api/gerar', express.json({ limit: '200kb' }), byMode, async (req, res, next) => {
    try {
      if (!req.is('application/json')) throw Errors.invalidType();
      const text = validateText(req.body?.texto, limits);
      await respond(req, res, text);
    } catch (err) {
      next(err);
    }
  });

  app.post(
    '/api/gerar/pdf',
    (req, res, next) => upload.single('arquivo')(req, res, (err) => next(err)),
    byMode,
    async (req, res, next) => {
      try {
        if (!req.file) throw Errors.emptyText();
        const raw = await extractPdfText(req.file.buffer, limits);
        req.file.buffer = null; // descarta o arquivo assim que o texto é extraído
        const text = validateText(raw, limits);
        await respond(req, res, text);
      } catch (err) {
        next(err);
      }
    },
  );

  app.use('/api', (req, res, next) => next(Errors.notFound()));

  // Tratamento central de erros: mensagem amigável ao usuário, detalhes só no log (RF11, RF16, RNF04)
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    let appErr = err;
    if (!(err instanceof AppError)) {
      if (err?.type === 'entity.too.large') appErr = Errors.tooLong(limits.MAX_CHARS);
      else if (err?.type === 'entity.parse.failed') appErr = Errors.invalidType();
      else if (err instanceof multer.MulterError)
        appErr = err.code === 'LIMIT_FILE_SIZE' ? Errors.pdfTooBig(Math.round(limits.MAX_PDF_BYTES / 1048576)) : Errors.invalidType();
      else appErr = Errors.internal(err?.message);
    }
    const level = appErr.status >= 500 ? 'error' : 'warn';
    logger[level]('erro_requisicao', {
      requestId: req.id,
      rota: req.path,
      codigo: appErr.code,
      status: appErr.status,
      detalhe: appErr.message,
    });
    res.status(appErr.status).json({ erro: { codigo: appErr.code, mensagem: appErr.userMessage, requestId: req.id } });
  });

  return app;
}
