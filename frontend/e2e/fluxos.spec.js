import { test, expect } from '@playwright/test';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const TEXTO = 'A fotossintese ocorre nos cloroplastos e usa a energia da luz para produzir glicose. '.repeat(5);
// sem pontuação de frase: nem o modo sem IA consegue montar material, então o erro original da IA aparece
const SEM_FRASES = 'termos soltos sem nenhuma frase completa '.repeat(8);
const DIDATICO = `A Revolução Industrial começou na Inglaterra no século XVIII. A máquina a vapor foi aperfeiçoada por James Watt por volta de 1769. A indústria têxtil foi o primeiro setor a se mecanizar. Os operários enfrentavam jornadas de até 16 horas e salários baixos. Em reação surgiram o ludismo e o cartismo, que reivindicava o voto para os trabalhadores. A Segunda Revolução Industrial, a partir de 1870, trouxe a eletricidade e o petróleo.`;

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
  await gerar(page, SEM_FRASES + ' CENARIO_FALHA_IA');
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('plano gratuito da API do Google Gemini');
  await expect(alert).not.toContainText(/stack|Error:|simulado/);
  await alert.getByRole('button', { name: /editar conteúdo/i }).click();
  await gerar(page, TEXTO);
  await expect(page.getByRole('tab', { name: /Resumo/ })).toBeVisible();
});

test('CTI08/CTI10 vistos pelo usuário: cota e tempo esgotado', async ({ page }) => {
  await gerar(page, SEM_FRASES + ' CENARIO_COTA');
  await expect(page.getByRole('alert')).toContainText('limite de uso gratuito');
  await page.getByRole('button', { name: /editar conteúdo/i }).click();
  await gerar(page, SEM_FRASES + ' CENARIO_TIMEOUT');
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

test('SEM-IA-E2E-01: modo sem IA com o gerador real, instantâneo e sem chamar a IA', async ({ page }) => {
  await page.getByLabel('Conteúdo de estudo').fill(DIDATICO);
  await page.getByRole('radio', { name: /Sem IA/ }).check();
  await page.getByRole('button', { name: /gerar material/i }).click();
  await expect(page.getByText('Gerado sem IA')).toBeVisible();
  await expect(page.getByText(/James Watt/).first()).toBeVisible();
  await page.getByRole('tab', { name: /Quiz/ }).click();
  expect(await page.getByRole('group').count()).toBeGreaterThanOrEqual(3);
  await semRolagemHorizontal(page);
});

test('SEM-IA-E2E-02: cota da IA esgotada → reserva automática sem IA, com aviso', async ({ page }) => {
  await gerar(page, DIDATICO + ' CENARIO_COTA');
  await expect(page.getByText(/A IA não estava disponível agora/)).toBeVisible();
  await expect(page.getByRole('tab', { name: /Flashcards/ })).toBeVisible();
});

test('HIST-E2E-01: histórico sobrevive ao recarregar a página e guarda a revisão', async ({ page }) => {
  await gerar(page);
  await page.getByRole('tab', { name: /Flashcards/ }).click();
  await page.getByRole('tab', { name: 'Revisar' }).click();
  await page.getByRole('button', { name: 'Mostrar resposta' }).click();
  await page.getByRole('button', { name: 'Acertei' }).click();
  await page.reload();
  const hist = page.getByRole('region', { name: 'Seus estudos recentes' });
  await expect(hist).toBeVisible();
  await hist.getByRole('button', { name: /^A fotossintese/ }).click();
  await page.getByRole('tab', { name: /Flashcards/ }).click();
  await page.getByRole('tab', { name: 'Revisar' }).click();
  await expect(page.getByText(/Dominados: 0 de 5 · na fila: 5/)).toBeVisible();
});

test('PROVA-E2E-01: modo prova, finalizar e refazer só as erradas', async ({ page }) => {
  await gerar(page);
  await page.getByRole('tab', { name: /Quiz/ }).click();
  await page.getByRole('tab', { name: 'Modo prova' }).click();
  for (let i = 0; i < 3; i++) await page.getByRole('group').nth(i).getByRole('button').nth(3).click();
  await expect(page.locator('.feedback')).toHaveCount(0);
  await page.getByRole('button', { name: /Finalizar prova/ }).click();
  await expect(page.getByText(/Pontuação final: \d+% de acertos\. Tempo:/)).toBeVisible();
  const redo = page.getByRole('button', { name: /Refazer só as erradas/ });
  if (await redo.count()) {
    await redo.click();
    await expect(page.getByText(/Refazendo \d questão/)).toBeVisible();
  }
});

test('CTU23b: abas de resultado cabem inteiras na tela', async ({ page }) => {
  await gerar(page);
  const vw = page.viewportSize().width;
  for (const name of [/Resumo/, /Flashcards/, /Quiz/]) {
    const box = await page.getByRole('tab', { name }).boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(vw);
  }
});
