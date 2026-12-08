import { LIMITS } from './limits.js';

const fmt = (n) => n.toLocaleString('pt-BR');

// Validação no navegador antes de enviar (RF03). O backend valida de novo (RNF03).
export function validateTextInput(text, limits = LIMITS) {
  const len = (text || '').trim().length;
  if (len === 0) return 'Cole o texto que você quer estudar antes de gerar o material.';
  if (len < limits.MIN_CHARS)
    return `O texto está curto demais (${fmt(len)} caracteres). Cole pelo menos ${fmt(limits.MIN_CHARS)} caracteres para gerar um bom material.`;
  if (len > limits.MAX_CHARS)
    return `O texto tem ${fmt(len)} caracteres e o limite é ${fmt(limits.MAX_CHARS)}. Reduza o conteúdo, por exemplo enviando um capítulo por vez.`;
  return null;
}

export function validatePdfFile(file, limits = LIMITS) {
  if (!file) return 'Escolha um arquivo PDF para enviar.';
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  if (!isPdf) return 'Apenas arquivos PDF são aceitos. Converta o arquivo para PDF ou cole o texto na aba "Colar texto".';
  if (file.size > limits.MAX_PDF_BYTES)
    return `O PDF tem ${(file.size / 1048576).toFixed(1).replace('.', ',')} MB e o limite é ${limits.MAX_PDF_BYTES / 1048576} MB. Envie um arquivo menor ou cole só o trecho que quer estudar.`;
  if (file.size === 0) return 'O arquivo está vazio. Escolha outro PDF.';
  return null;
}
