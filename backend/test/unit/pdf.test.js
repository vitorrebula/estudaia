import { describe, it, expect } from 'vitest';
import { extractPdfText, looksLikePdf } from '../../src/pdf/extract.js';
import { makeImageOnlyPdf, makeTextPdf } from '../support/fixtures.js';

describe('extractPdfText (RF02, RF12)', () => {
  it('extrai texto de PDF com texto selecionável', async () => {
    const text = await extractPdfText(await makeTextPdf());
    expect(text).toMatch(/fotossintese/i);
    expect(text).toMatch(/ciclo de Calvin/);
  });
  it('rejeita PDF sem texto extraível (digitalizado) com aviso de OCR', async () => {
    await expect(extractPdfText(await makeImageOnlyPdf())).rejects.toMatchObject({ code: 'PDF_SEM_TEXTO', status: 422 });
  });
  it('rejeita arquivo que não é PDF pela assinatura, mesmo com extensão .pdf', async () => {
    await expect(extractPdfText(Buffer.from('PK\u0003\u0004 docx disfarçado'))).rejects.toMatchObject({ code: 'ARQUIVO_NAO_PDF' });
  });
  it('rejeita PDF corrompido', async () => {
    const good = await makeTextPdf();
    const broken = Buffer.concat([good.subarray(0, 20), Buffer.from('lixo'.repeat(50))]);
    await expect(extractPdfText(broken)).rejects.toMatchObject({ code: 'PDF_CORROMPIDO' });
  });
  it('rejeita PDF acima do limite de bytes', async () => {
    const pdf = await makeTextPdf();
    await expect(extractPdfText(pdf, { MAX_PDF_BYTES: 100, MIN_PDF_TEXT_CHARS: 50 })).rejects.toMatchObject({ code: 'PDF_GRANDE' });
  });
  it('looksLikePdf', () => {
    expect(looksLikePdf(Buffer.from('%PDF-1.7'))).toBe(true);
    expect(looksLikePdf(Buffer.from('hello'))).toBe(false);
    expect(looksLikePdf('%PDF-1.7')).toBe(false);
  });
});
