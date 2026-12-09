// Erros de domínio com mensagem amigável para o usuário (RF11, RNF11)
// e código HTTP. Detalhes internos ficam só no log (RNF04).

export class AppError extends Error {
  constructor(code, status, userMessage, internal) {
    super(internal || code);
    this.code = code;
    this.status = status;
    this.userMessage = userMessage;
  }
}

export const Errors = {
  emptyText: () =>
    new AppError('TEXTO_VAZIO', 400, 'Nenhum conteúdo foi enviado. Cole um texto ou envie um PDF para estudar.'),
  tooShort: (min) =>
    new AppError(
      'TEXTO_CURTO',
      400,
      `O texto é curto demais para gerar material de estudo. Envie pelo menos ${min} caracteres.`,
    ),
  tooLong: (max) =>
    new AppError(
      'TEXTO_LONGO',
      413,
      `O texto passa do limite de ${max.toLocaleString('pt-BR')} caracteres. Reduza o conteúdo (por exemplo, envie um capítulo por vez).`,
    ),
  invalidType: () =>
    new AppError('TIPO_INVALIDO', 400, 'Formato inválido. Envie um texto ou um arquivo PDF.'),
  notPdf: () =>
    new AppError('ARQUIVO_NAO_PDF', 415, 'Apenas arquivos PDF são aceitos. Converta o arquivo para PDF ou cole o texto.'),
  pdfTooBig: (maxMb) =>
    new AppError('PDF_GRANDE', 413, `O PDF passa do limite de ${maxMb} MB. Envie um arquivo menor ou cole só o trecho que quer estudar.`),
  pdfCorrupted: () =>
    new AppError('PDF_CORROMPIDO', 400, 'Não foi possível ler este PDF. Ele pode estar corrompido ou protegido por senha. Tente outro arquivo ou cole o texto.'),
  pdfNoText: () =>
    new AppError(
      'PDF_SEM_TEXTO',
      422,
      'Este PDF não tem texto selecionável (parece ser uma imagem digitalizada). O EstudaIA ainda não faz leitura de imagens (OCR): cole o texto manualmente ou use outro PDF.',
    ),
  aiQuota: () =>
    new AppError('IA_LIMITE', 503, 'O limite de uso gratuito da IA foi atingido no momento. O EstudaIA usa o plano gratuito da API do Google Gemini, que tem limites de uso e pode ficar lento ou instável em horários de pico. Aguarde alguns minutos e tente novamente.'),
  aiUnavailable: (internal) =>
    new AppError('IA_INDISPONIVEL', 502, 'O serviço de IA do Google não respondeu agora. O EstudaIA usa o plano gratuito da API do Google Gemini, que tem limites de uso e pode ficar lento ou instável em horários de pico. Tente novamente em instantes.', internal),
  aiTimeout: () =>
    new AppError('IA_TEMPO_ESGOTADO', 504, 'A IA demorou demais para responder. O EstudaIA usa o plano gratuito da API do Google Gemini, que tem limites de uso e pode ficar lento ou instável em horários de pico. Tente novamente em instantes ou envie um texto menor.'),
  aiBadResponse: (internal) =>
    new AppError('IA_RESPOSTA_INVALIDA', 502, 'A IA devolveu uma resposta fora do formato esperado. Tente novamente.', internal),
  aiNotConfigured: () =>
    new AppError('IA_NAO_CONFIGURADA', 503, 'O serviço de IA não está configurado no servidor. Avise o responsável pelo sistema.'),
  localInsufficient: () =>
    new AppError(
      'SEM_IA_INSUFICIENTE',
      422,
      'O modo sem IA não encontrou frases suficientes neste texto para montar o material. Envie um texto mais longo, com frases completas, ou tente gerar com IA.',
    ),
  rateLimited: (minutes) =>
    new AppError('LIMITE_REQUISICOES', 429, `Você atingiu o limite de gerações. Aguarde cerca de ${minutes} minuto(s) e tente novamente.`),
  notFound: () => new AppError('NAO_ENCONTRADO', 404, 'Recurso não encontrado.'),
  internal: (internal) =>
    new AppError('ERRO_INTERNO', 500, 'Ocorreu um erro inesperado ao processar seu conteúdo. Tente novamente.', internal),
};
