import { test, expect } from '@playwright/test';
import { PDFDocument, StandardFonts } from 'pdf-lib';

const IMG = '../docs/img';

// Captura de página inteira com a rolagem no topo (o cabeçalho fixo não aparece no meio da imagem)
// e depois das animações curtas (virada do cartão, troca de aba).
async function capture(page, path, fullPage) {
  if (fullPage) await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
  await page.screenshot({ path, fullPage });
}

test('CTI25: texto de exemplo → resumo, flashcards e quiz com Gemini real', async ({ page }, info) => {
  const shot = (n) => capture(page, `${IMG}/${info.project.name}-${n}.png`, n !== 'carregando');
  const apiCalls = [];
  page.on('request', (r) => apiCalls.push(r.url()));

  await page.goto('/');
  await page.getByLabel('Usar um texto de exemplo').selectOption('fotossintese');
  await shot('entrada');
  const t0 = Date.now();
  await page.getByRole('button', { name: /gerar material/i }).click();
  await expect(page.getByRole('status')).toBeVisible();
  await shot('carregando');
  await expect(page.getByRole('tab', { name: /Resumo/ })).toBeVisible({ timeout: 90000 });
  const seconds = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`[${info.project.name}] tempo até o resultado: ${seconds}s`);
  await shot('resumo');

  await page.getByRole('tab', { name: /Flashcards/ }).click();
  await page.locator('.flashcard').click();
  await shot('flashcards');

  await page.getByRole('tab', { name: /Quiz/ }).click();
  const groups = page.getByRole('group');
  const n = await groups.count();
  expect(n).toBeGreaterThanOrEqual(3);
  for (let i = 0; i < n; i++) await groups.nth(i).getByRole('button').nth(i % 4).click();
  await expect(page.getByText(/Pontuação final: \d+% de acertos/)).toBeVisible();
  await shot('quiz');

  expect(apiCalls.filter((u) => u.includes('/api/gerar'))).toHaveLength(1);
  expect(apiCalls.some((u) => /generativelanguage|googleapis\.com\/v1/.test(u))).toBe(false);
  const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(sw).toBeLessThanOrEqual(cw);
});

test('CTI25: PDF com texto e PDF digitalizado no ambiente hospedado', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'basta em um viewport');
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const p = doc.addPage();
  const lines = [
    'Pilhas seguem a politica LIFO: o ultimo elemento inserido e o primeiro removido.',
    'As operacoes basicas da pilha sao push (inserir no topo) e pop (remover do topo).',
    'Filas seguem a politica FIFO: o primeiro elemento inserido e o primeiro removido.',
    'As operacoes basicas da fila sao enqueue (inserir no final) e dequeue (remover do inicio).',
    'Pilhas sao usadas na pilha de execucao de funcoes e no recurso de desfazer.',
    'Filas sao usadas em filas de impressao e no escalonamento de processos.',
  ];
  lines.forEach((l, i) => p.drawText(l, { x: 40, y: 780 - i * 18, size: 11, font }));
  await page.goto('/');
  await page.getByRole('tab', { name: 'Enviar PDF' }).click();
  await page.getByLabel('Arquivo PDF').setInputFiles({ name: 'pilhas-e-filas.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await doc.save()) });
  await page.getByRole('button', { name: /gerar material/i }).click();
  await expect(page.getByRole('tab', { name: /Resumo/ })).toBeVisible({ timeout: 90000 });

  const scan = await PDFDocument.create();
  scan.addPage().drawRectangle({ x: 50, y: 300, width: 400, height: 300 });
  await page.getByRole('button', { name: 'Novo estudo' }).click();
  await page.getByRole('tab', { name: 'Enviar PDF' }).click();
  await page.getByLabel('Arquivo PDF').setInputFiles({ name: 'digitalizado.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await scan.save()) });
  await page.getByRole('button', { name: /gerar material/i }).click();
  await expect(page.getByRole('alert')).toContainText('OCR');
  await capture(page, `${IMG}/erro-pdf-digitalizado.png`, true);
});

test('CTI02 em produção: o JavaScript servido não contém chave nem URL do Gemini', async ({ page, request }, info) => {
  test.skip(info.project.name !== 'desktop', 'basta em um viewport');
  await page.goto('/');
  const scripts = await page.locator('script[src]').evaluateAll((els) => els.map((e) => e.src));
  for (const src of scripts) {
    const js = await (await request.get(src)).text();
    expect(js).not.toMatch(/AIza[0-9A-Za-z_-]{20,}|generativelanguage|GEMINI_API_KEY/);
  }
});

test('SEM-IA em produção: gerador local, revisão espaçada, modo prova e histórico', async ({ page }, info) => {
  const shot = (n) => capture(page, `${IMG}/${info.project.name}-${n}.png`, true);
  await page.goto('/');
  await page.getByLabel('Usar um texto de exemplo').selectOption('revolucao-industrial');
  await page.getByRole('radio', { name: /Sem IA/ }).check();
  await shot('entrada-modos');
  const t0 = Date.now();
  await page.getByRole('button', { name: /gerar material/i }).click();
  await expect(page.getByText('Gerado sem IA')).toBeVisible();
  console.log(`[${info.project.name}] modo sem IA: ${((Date.now() - t0) / 1000).toFixed(2)}s`);
  await shot('sem-ia-resumo');

  await page.getByRole('tab', { name: /Flashcards/ }).click();
  await page.getByRole('tab', { name: 'Revisar' }).click();
  await page.getByRole('button', { name: 'Mostrar resposta' }).click();
  await page.getByRole('button', { name: 'Acertei' }).click();
  await page.getByRole('button', { name: 'Mostrar resposta' }).click();
  await shot('revisar');

  await page.getByRole('tab', { name: /Quiz/ }).click();
  await page.getByRole('tab', { name: 'Modo prova' }).click();
  const n = await page.getByRole('group').count();
  for (let i = 0; i < n; i++) await page.getByRole('group').nth(i).getByRole('button').nth(i % 2).click();
  await page.getByRole('button', { name: /Finalizar prova/ }).click();
  await expect(page.getByText(/Tempo:/)).toBeVisible();
  await shot('prova');

  await page.reload();
  await expect(page.getByRole('region', { name: 'Seus estudos recentes' })).toBeVisible();
  await shot('historico');
});
