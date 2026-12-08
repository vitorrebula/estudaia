import { extractText, getDocumentProxy } from 'unpdf';
import { LIMITS } from '../config.js';
import { Errors } from '../errors.js';

export function looksLikePdf(buffer) {
  return Buffer.isBuffer(buffer) && buffer.length > 5 && buffer.subarray(0, 5).toString('latin1') === '%PDF-';
}

// Extrai o texto de um PDF em memória (RF02). Nada é gravado em disco (RNF08).
// PDFs sem texto extraível (digitalizados) são rejeitados (RF12).
export async function extractPdfText(buffer, limits = LIMITS) {
  if (!looksLikePdf(buffer)) throw Errors.notPdf();
  if (buffer.length > limits.MAX_PDF_BYTES) throw Errors.pdfTooBig(Math.round(limits.MAX_PDF_BYTES / 1024 / 1024));
  let text;
  try {
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    const result = await extractText(pdf, { mergePages: true });
    text = Array.isArray(result.text) ? result.text.join('\n') : result.text;
  } catch {
    throw Errors.pdfCorrupted();
  }
  const meaningful = (text || '').replace(/\s+/g, '');
  if (meaningful.length < limits.MIN_PDF_TEXT_CHARS) throw Errors.pdfNoText();
  return text;
}
