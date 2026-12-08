import { test, expect } from '@playwright/test';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const TEXTO = 'A fotossintese ocorre nos cloroplastos e usa a energia da luz para produzir glicose. '.repeat(5);

async function textPdf() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage();
  for (let i = 0; i < 8; i++) page.drawText('A fotossintese ocorre nos cloroplastos e libera oxigenio.', { x: 40, y: 760 - i * 16, size: 11, font });
  return Buffer.from(await doc.save());
}
async function scannedPdf() {
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  page.drawRectangle({ x: 40, y: 400, width: 400, height: 300, color: rgb(0.3, 0.3, 0.3) });
  return Buffer.from(await doc.save());
}

async function gerar(page, texto = TEXTO) {
  await page.getByLabel('Conteúdo de estudo').fill(texto);
  await page.getByRole('button', { name: /gerar material/i }).click();
}

async function semRolagemHorizontal(page) {
  const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(sw).toBeLessThanOrEqual(cw);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('CTU01/CTU09/CTU25: fluxo completo com texto, resultados em abas', async ({ page }) => {
  await gerar(page);
  await expect(page.getByRole('status')).toContainText('preparando o material');
  await expect(page.getByRole('tab', { name: /Resumo/ })).toBeVisible();
  await expect(page.getByText('Conteúdo gerado por IA')).toBeVisible();
  await page.getByRole('tab', { name: /Flashcards/ }).click();
  await expect(page.getByText('Cartão 1 de 5')).toBeVisible();
  await page.getByRole('tab', { name: /Quiz/ }).click();
  await expect(page.getByRole('group')).toHaveCount(3);
  await semRolagemHorizontal(page);
});

test('CTU08/CTI01: um clique duplo gera uma única requisição, só ao backend', async ({ page }) => {
  const requests = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.getByLabel('Conteúdo de estudo').fill(TEXTO);
  await page.getByRole('button', { name: /gerar material/i }).dblclick();
  await expect(page.getByRole('tab', { name: /Resumo/ })).toBeVisible();
  expect(requests.filter((u) => u.includes('/api/gerar'))).toHaveLength(1);
  expect(requests.some((u) => /googleapis|generativelanguage/.test(u))).toBe(false);
});

test('CTU02/CTI23: envio de PDF com texto', async ({ page }) => {
  await page.getByRole('tab', { name: 'Enviar PDF' }).click();
  await page.getByLabel('Arquivo PDF').setInputFiles({ name: 'apostila.pdf', mimeType: 'application/pdf', buffer: await textPdf() });
  await page.getByRole('button', { name: /gerar material/i }).click();
  await expect(page.getByRole('tab', { name: /Quiz/ })).toBeVisible();
});

test('CTU06/CTI24: PDF digitalizado é rejeitado com aviso de OCR', async ({ page }) => {
  await page.getByRole('tab', { name: 'Enviar PDF' }).click();
  await page.getByLabel('Arquivo PDF').setInputFiles({ name: 'scan.pdf', mimeType: 'application/pdf', buffer: await scannedPdf() });
  await page.getByRole('button', { name: /gerar material/i }).click();
  await expect(page.getByRole('alert')).toContainText('OCR');
});

test('CTU03: texto vazio bloqueado', async ({ page }) => {
  await page.getByRole('button', { name: /gerar material/i }).click();
  await expect(page.getByRole('alert')).toContainText('Cole o texto');
});

test('CTU16: IA indisponível explica o plano gratuito e app segue utilizável', async ({ page }) => {
  await gerar(page, TEXTO + ' CENARIO_FALHA_IA');
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('plano gratuito da API do Google Gemini');
  await expect(alert).not.toContainText(/stack|Error:|simulado/);
  await alert.getByRole('button', { name: /editar conteúdo/i }).click();
  await gerar(page, TEXTO);
  await expect(page.getByRole('tab', { name: /Resumo/ })).toBeVisible();
});

test('CTI08/CTI10 vistos pelo usuário: cota e tempo esgotado', async ({ page }) => {
  await gerar(page, TEXTO + ' CENARIO_COTA');
  await expect(page.getByRole('alert')).toContainText('limite de uso gratuito');
  await page.getByRole('button', { name: /editar conteúdo/i }).click();
  await gerar(page, TEXTO + ' CENARIO_TIMEOUT');
  await expect(page.getByRole('alert')).toContainText('demorou demais');
});

test('CTU13/CTU15/CTU19: quiz, flashcards e novo estudo sem recarregar', async ({ page }) => {
  await gerar(page);
  await page.getByRole('tab', { name: /Flashcards/ }).click();
  await page.getByRole('button', { name: /Clique para ver a resposta/ }).click();
  await expect(page.getByText('Nos cloroplastos.')).toBeVisible();
  await page.getByRole('button', { name: /Próximo/ }).click();
  await expect(page.getByText('Cartão 2 de 5')).toBeVisible();
  await page.getByRole('tab', { name: /Quiz/ }).click();
  for (let i = 0; i < 3; i++) await page.getByRole('group').nth(i).getByRole('button').first().click();
  await expect(page.getByText(/Pontuação final: \d+% de acertos/)).toBeVisible();
  await page.getByRole('button', { name: 'Novo estudo' }).click();
  await expect(page.getByLabel('Conteúdo de estudo')).toHaveValue('');
});

test('CTU23/CTU24: layout sem rolagem horizontal e botões acionáveis', async ({ page }) => {
  await semRolagemHorizontal(page);
  await gerar(page);
  await page.getByRole('tab', { name: /Quiz/ }).click();
  await semRolagemHorizontal(page);
  const box = await page.getByRole('button', { name: 'Novo estudo' }).boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(36);
});
