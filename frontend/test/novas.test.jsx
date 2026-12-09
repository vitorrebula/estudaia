import { describe, it, expect, vi } from 'vitest';
import { render, screen, within, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../src/App.jsx';
import Quiz from '../src/components/Quiz.jsx';
import { initLeitner, normalizeLeitner, rate, leitnerStats } from '../src/lib/leitner.js';
import { createHistory, makeTitle, MAX_ITEMS } from '../src/lib/history.js';
import { ApiError } from '../src/lib/api.js';
import { RESULT, LONG_TEXT } from './fixtures.js';

const LOCAL = { ...RESULT, meta: { origem: 'local', motivo: 'escolha' } };
const FALLBACK = { ...RESULT, meta: { origem: 'local', motivo: 'IA_LIMITE' } };

function setup(api = {}) {
  const fullApi = { generateFromText: vi.fn(async () => RESULT), generateFromPdf: vi.fn(async () => RESULT), ...api };
  const user = userEvent.setup();
  const utils = render(<App api={fullApi} />);
  return { api: fullApi, user, ...utils };
}
async function generate(user, { semIa = false, texto = LONG_TEXT } = {}) {
  await user.click(screen.getByLabelText('Conteúdo de estudo'));
  await user.paste(texto);
  if (semIa) await user.click(screen.getByRole('radio', { name: /Sem IA/ }));
  await user.click(screen.getByRole('button', { name: /gerar material/i }));
  await screen.findByRole('tab', { name: /resumo/i });
}

describe('Leitner (repetição espaçada)', () => {
  it('acertar duas vezes domina o cartão e o tira da fila', () => {
    let s = initLeitner(2);
    s = rate(s, 'acertei'); // cartão 0 → caixa 2, vai pro fim
    expect(s.queue).toEqual([1, 0]);
    s = rate(s, 'acertei'); // cartão 1 → caixa 2
    s = rate(s, 'acertei'); // cartão 0 → caixa 3 (dominado)
    expect(s.queue).toEqual([1]);
    expect(leitnerStats(s)).toMatchObject({ mastered: 1, remaining: 1, done: false });
    s = rate(s, 'acertei');
    expect(leitnerStats(s)).toMatchObject({ mastered: 2, done: true });
    expect(rate(s, 'acertei')).toBe(s); // fila vazia não muda
  });
  it('errar volta para a caixa 1 e reaparece 2 cartões depois; difícil, 4 depois', () => {
    let s = initLeitner(6);
    s = rate(s, 'acertei'); // 0 na caixa 2
    s = { ...s, queue: [0, 1, 2, 3, 4, 5] };
    s = rate(s, 'errei');
    expect(s.boxes[0]).toBe(1);
    expect(s.queue).toEqual([1, 2, 0, 3, 4, 5]);
    s = rate(s, 'dificil');
    expect(s.queue).toEqual([2, 0, 3, 4, 1, 5]);
  });
  it('normaliza estado inválido ou de outro tamanho', () => {
    expect(normalizeLeitner(null, 3)).toEqual(initLeitner(3));
    expect(normalizeLeitner({ boxes: [1, 2], queue: [0] }, 3)).toEqual(initLeitner(3));
    expect(normalizeLeitner({ boxes: [9, 0, 2], queue: [0, 7, 2] }, 3)).toEqual({ boxes: [3, 1, 2], queue: [0, 2] });
  });
});

describe('histórico local', () => {
  const mk = (id) => ({ id, titulo: id, criadoEm: '2026-12-09T10:00:00Z', resumo: 'r', flashcards: [], quiz: [] });
  it('salva, atualiza sem duplicar, limita a quantidade, remove e limpa', () => {
    const h = createHistory(localStorage);
    for (let i = 0; i < MAX_ITEMS + 3; i++) h.save(mk(`s${i}`));
    expect(h.list()).toHaveLength(MAX_ITEMS);
    expect(h.list()[0].id).toBe(`s${MAX_ITEMS + 2}`);
    h.save({ ...mk('s5'), titulo: 'novo' });
    expect(h.list()[0]).toMatchObject({ id: 's5', titulo: 'novo' });
    expect(h.list().filter((s) => s.id === 's5')).toHaveLength(1);
    h.remove('s5');
    expect(h.list().some((s) => s.id === 's5')).toBe(false);
    h.clear();
    expect(h.list()).toEqual([]);
  });
  it('tolera dados corrompidos e armazenamento cheio', () => {
    localStorage.setItem('estudaia:historico:v1', '{quebrado');
    expect(createHistory(localStorage).list()).toEqual([]);
    const full = { getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); }, removeItem: () => {} };
    expect(createHistory(full).save(mk('x'))).toBe(false);
  });
  it('título a partir do texto ou do nome do PDF', () => {
    expect(makeTitle({ kind: 'pdf', file: { name: 'Apostila Cap 3.pdf' } })).toBe('Apostila Cap 3');
    expect(makeTitle({ kind: 'texto', texto: 'Linha curta\nresto' })).toBe('Linha curta');
    expect(makeTitle({ kind: 'texto', texto: 'x'.repeat(100) })).toHaveLength(58);
  });
});

describe('Modo sem IA na interface', () => {
  it('SEM-IA-UI-01: escolher "Sem IA" envia modo local e mostra o aviso correspondente', async () => {
    const { api, user } = setup({ generateFromText: vi.fn(async () => LOCAL) });
    await generate(user, { semIa: true });
    expect(api.generateFromText).toHaveBeenCalledWith(LONG_TEXT, 'local');
    expect(screen.getByText('Gerado sem IA')).toBeInTheDocument();
    expect(screen.queryByText(/Conteúdo gerado por IA \(Gemini\)/)).toBeNull();
  });

  it('SEM-IA-UI-02: reserva automática explica o limite do plano gratuito e permite tentar com IA', async () => {
    const api = { generateFromText: vi.fn().mockResolvedValueOnce(FALLBACK).mockResolvedValueOnce(RESULT) };
    const { user } = setup(api);
    await generate(user);
    expect(screen.getByText(/A IA não estava disponível agora/)).toBeInTheDocument();
    expect(screen.getByText(/plano gratuito da API do Google Gemini/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tentar gerar com IA' }));
    expect(await screen.findByText(/Conteúdo gerado por IA \(Gemini\)/)).toBeInTheDocument();
    expect(api.generateFromText).toHaveBeenLastCalledWith(LONG_TEXT, 'ia');
  });

  it('SEM-IA-UI-03: em erro da IA, botão "Gerar sem IA" refaz o pedido no modo local', async () => {
    const api = { generateFromText: vi.fn().mockRejectedValueOnce(new ApiError('A IA não respondeu...', 'IA_INDISPONIVEL')).mockResolvedValueOnce(LOCAL) };
    const { user } = setup(api);
    await user.click(screen.getByLabelText('Conteúdo de estudo'));
    await user.paste(LONG_TEXT);
    await user.click(screen.getByRole('button', { name: /gerar material/i }));
    await user.click(await screen.findByRole('button', { name: 'Gerar sem IA' }));
    expect(await screen.findByText('Gerado sem IA')).toBeInTheDocument();
    expect(api.generateFromText).toHaveBeenLastCalledWith(LONG_TEXT, 'local');
  });
});

describe('Repetição espaçada na interface', () => {
  it('SRS-UI-01: revisar com Errei/Difícil/Acertei até dominar todos', async () => {
    const { user } = setup();
    await generate(user);
    await user.click(screen.getByRole('tab', { name: /flashcards/i }));
    await user.click(screen.getByRole('tab', { name: 'Revisar' }));
    expect(screen.getByText('Dominados: 0 de 3 · na fila: 3')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Acertei' })).toBeNull(); // só depois de ver a resposta
    await user.click(screen.getByRole('button', { name: 'Mostrar resposta' }));
    await user.click(screen.getByRole('button', { name: 'Errei' }));
    for (let i = 0; i < 6; i++) {
      await user.click(screen.getByRole('button', { name: 'Mostrar resposta' }));
      await user.click(screen.getByRole('button', { name: 'Acertei' }));
    }
    expect(screen.getByText('Tudo dominado!')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Recomeçar revisão' }));
    expect(screen.getByText('Dominados: 0 de 3 · na fila: 3')).toBeInTheDocument();
  });

  it('SRS-UI-02: editar, adicionar e excluir flashcards; validação de campos vazios', async () => {
    const { user } = setup();
    await generate(user);
    await user.click(screen.getByRole('tab', { name: /flashcards/i }));
    await user.click(screen.getByRole('tab', { name: 'Editar' }));
    await user.clear(screen.getByLabelText('Resposta 1'));
    await user.type(screen.getByLabelText('Resposta 1'), 'Cloroplastos (editado)');
    await user.click(screen.getByRole('button', { name: 'Excluir cartão 3' }));
    await user.click(screen.getByRole('button', { name: 'Adicionar cartão' }));
    await user.type(screen.getByLabelText('Pergunta 3'), 'Pergunta nova?');
    await user.click(screen.getByRole('button', { name: 'Salvar cartões' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Preencha a pergunta e a resposta/);
    await user.type(screen.getByLabelText('Resposta 3'), 'Resposta nova');
    await user.click(screen.getByRole('button', { name: 'Salvar cartões' }));
    expect(screen.getByRole('tab', { name: /flashcards/i })).toHaveTextContent('3');
    await user.click(screen.getByRole('button', { name: /Clique para ver a resposta/ }));
    expect(screen.getByText('Cloroplastos (editado)')).toBeInTheDocument();
  });
});

describe('Histórico na interface', () => {
  it('HIST-UI-01: estudo fica no histórico, reabre sem chamar a API e mantém progresso e edições', async () => {
    const { api, user, unmount } = setup();
    await generate(user);
    await user.click(screen.getByRole('tab', { name: /flashcards/i }));
    await user.click(screen.getByRole('tab', { name: 'Revisar' }));
    await user.click(screen.getByRole('button', { name: 'Mostrar resposta' }));
    await user.click(screen.getByRole('button', { name: 'Acertei' }));
    unmount();

    // "recarregar a página": nova instância do App lendo o mesmo navegador
    const api2 = { generateFromText: vi.fn(), generateFromPdf: vi.fn() };
    const user2 = userEvent.setup();
    render(<App api={api2} />);
    const hist = screen.getByRole('region', { name: 'Seus estudos recentes' });
    expect(within(hist).getByText(/com IA · 3 flashcards/)).toBeInTheDocument();
    await user2.click(within(hist).getByRole('button', { name: /^A fotossíntese é um processo/ }));
    expect(screen.getByText('Ocorre nos cloroplastos.')).toBeInTheDocument();
    expect(api2.generateFromText).not.toHaveBeenCalled();
    expect(api.generateFromText).toHaveBeenCalledTimes(1);
    await user2.click(screen.getByRole('tab', { name: /flashcards/i }));
    await user2.click(screen.getByRole('tab', { name: 'Revisar' }));
    expect(screen.getByText(/na fila: 3/)).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('estudaia:historico:v1'))[0].srs.boxes).toEqual([2, 1, 1]);
  });

  it('HIST-UI-02: excluir um item e apagar todo o histórico', async () => {
    const { user } = setup();
    await generate(user);
    await user.click(screen.getByRole('button', { name: 'Novo estudo' }));
    await generate(user, { texto: 'Outro texto de estudo sobre química. '.repeat(8) });
    await user.click(screen.getByRole('button', { name: 'Novo estudo' }));
    const hist = screen.getByRole('region', { name: 'Seus estudos recentes' });
    expect(within(hist).getAllByRole('listitem')).toHaveLength(2);
    await user.click(within(hist).getByRole('button', { name: /Excluir Outro texto/ }));
    expect(within(hist).getAllByRole('listitem')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Apagar histórico' }));
    expect(screen.queryByRole('region', { name: 'Seus estudos recentes' })).toBeNull();
    expect(localStorage.getItem('estudaia:historico:v1')).toBeNull();
  });

  it('HIST-UI-03: melhor nota do quiz é guardada', async () => {
    const { user } = setup();
    await generate(user);
    await user.click(screen.getByRole('tab', { name: /quiz/i }));
    const g = () => screen.getAllByRole('group');
    await user.click(within(g()[0]).getByRole('button', { name: /Cloroplasto/ }));
    await user.click(within(g()[1]).getByRole('button', { name: /Oxigênio/ }));
    await user.click(within(g()[2]).getByRole('button', { name: /Krebs/ }));
    expect(JSON.parse(localStorage.getItem('estudaia:historico:v1'))[0].melhorNota).toBe(67);
  });
});

describe('Modo prova e refazer erradas', () => {
  const qs = RESULT.quiz;

  it('PROVA-01: sem correção até finalizar, permite trocar resposta, cronômetro e nota final', async () => {
    let t = 0;
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onFinish = vi.fn();
    render(<Quiz questions={qs} onFinish={onFinish} now={() => t} />);
    await user.click(screen.getByRole('tab', { name: 'Modo prova' }));
    const g = () => screen.getAllByRole('group');
    await user.click(within(g()[0]).getByRole('button', { name: /Mitocôndria/ }));
    expect(screen.queryByText(/Resposta incorreta/)).toBeNull(); // sem correção imediata
    await user.click(within(g()[0]).getByRole('button', { name: /Cloroplasto/ })); // troca a resposta
    await user.click(within(g()[1]).getByRole('button', { name: /Hélio/ }));
    t = 83_000;
    await act(async () => { vi.advanceTimersByTime(1000); });
    expect(screen.getByText(/^01:23 · \d+ de 3 respondidas$/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Finalizar prova (1 sem resposta)' }));
    expect(screen.getByText('1 de 3')).toBeInTheDocument();
    expect(screen.getByText(/Pontuação final: 33% de acertos\. Tempo: 01:23\./)).toBeInTheDocument();
    expect(screen.getByText(/Sem resposta\. A correta é B\) Calvin/)).toBeInTheDocument();
    expect(onFinish).toHaveBeenCalledWith(33);
    vi.useRealTimers();
  });

  it('PROVA-02: refazer só as erradas mostra apenas essas questões', async () => {
    const user = userEvent.setup();
    render(<Quiz questions={qs} />);
    const g = () => screen.getAllByRole('group');
    await user.click(within(g()[0]).getByRole('button', { name: /Cloroplasto/ }));
    await user.click(within(g()[1]).getByRole('button', { name: /Hélio/ }));
    await user.click(within(g()[2]).getByRole('button', { name: /Krebs/ }));
    await user.click(screen.getByRole('button', { name: 'Refazer só as erradas (2)' }));
    expect(g()).toHaveLength(2);
    expect(screen.getByText(/Refazendo 2 questão/)).toBeInTheDocument();
    expect(screen.getByText(/Gás liberado\?/)).toBeInTheDocument();
    expect(screen.queryByText(/Organela da fotossíntese\?/)).toBeNull();
    await user.click(within(g()[0]).getByRole('button', { name: /Oxigênio/ }));
    await user.click(within(g()[1]).getByRole('button', { name: /Calvin/ }));
    expect(screen.getByText('2 de 2')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Refazer só as erradas/ })).toBeNull();
  });
});
