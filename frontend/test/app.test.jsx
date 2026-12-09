import { describe, it, expect, vi } from 'vitest';
import { render, screen, within, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../src/App.jsx';
import { RESULT, LONG_TEXT } from './fixtures.js';
import { ApiError } from '../src/lib/api.js';

function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

function setup(api = {}) {
  const fullApi = { generateFromText: vi.fn(async () => RESULT), generateFromPdf: vi.fn(async () => RESULT), ...api };
  const user = userEvent.setup();
  render(<App api={fullApi} />);
  return { api: fullApi, user };
}

const textarea = () => screen.getByLabelText('Conteúdo de estudo');
const submitBtn = () => screen.getByRole('button', { name: /gerar material/i });

async function generate(user) {
  await user.click(textarea());
  await user.paste(LONG_TEXT);
  await user.click(submitBtn());
  await screen.findByRole('tab', { name: /resumo/i });
}

describe('Fluxos de uso', () => {
  it('CTU01: colar texto, gerar e ver resultados', async () => {
    const { api, user } = setup();
    await generate(user);
    expect(api.generateFromText).toHaveBeenCalledWith(LONG_TEXT, 'ia');
    expect(screen.getByText('Ocorre nos cloroplastos.')).toBeInTheDocument();
  });

  it('CTU02: enviar PDF', async () => {
    const { api, user } = setup();
    await user.click(screen.getByRole('tab', { name: 'Enviar PDF' }));
    const file = new File(['%PDF-1.4 conteudo'], 'apostila.pdf', { type: 'application/pdf' });
    await user.upload(screen.getByLabelText('Arquivo PDF'), file);
    expect(screen.getByText('apostila.pdf')).toBeInTheDocument();
    await user.click(submitBtn());
    await screen.findByRole('tab', { name: /flashcards/i });
    expect(api.generateFromPdf).toHaveBeenCalledWith(file, 'ia');
  });

  it('CTU03: texto vazio bloqueado no front-end com mensagem', async () => {
    const { api, user } = setup();
    await user.click(submitBtn());
    expect(screen.getByRole('alert')).toHaveTextContent(/Cole o texto/);
    await user.type(textarea(), '     ');
    await user.click(submitBtn());
    expect(screen.getByRole('alert')).toHaveTextContent(/Cole o texto/);
    expect(api.generateFromText).not.toHaveBeenCalled();
  });

  it('CTU04: texto acima do limite mostra aviso e não envia', async () => {
    const { api, user } = setup();
    await user.click(textarea());
    await user.paste('a'.repeat(20001));
    expect(screen.getByText(/20\.001 \/ 20\.000/)).toHaveClass('over');
    await user.click(submitBtn());
    expect(screen.getByRole('alert')).toHaveTextContent(/limite é 20\.000.*Reduza/);
    expect(api.generateFromText).not.toHaveBeenCalled();
  });

  it('CTU05: arquivo que não é PDF é recusado', async () => {
    const { api, user } = setup();
    await user.click(screen.getByRole('tab', { name: 'Enviar PDF' }));
    const input = screen.getByLabelText('Arquivo PDF');
    for (const [name, type] of [['a.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'], ['foto.jpg', 'image/jpeg'], ['notas.txt', 'text/plain']]) {
      await userEvent.setup({ applyAccept: false }).upload(input, new File(['x'], name, { type }));
      expect(screen.getByRole('alert')).toHaveTextContent(/Apenas arquivos PDF/);
    }
    await user.click(submitBtn());
    expect(api.generateFromPdf).not.toHaveBeenCalled();
  });

  it('CTU06: PDF digitalizado mostra aviso de OCR vindo do backend, sem botão de repetir', async () => {
    const { user } = setup({ generateFromPdf: vi.fn(async () => { throw new ApiError('Este PDF não tem texto selecionável... (OCR): cole o texto manualmente.', 'PDF_SEM_TEXTO'); }) });
    await user.click(screen.getByRole('tab', { name: 'Enviar PDF' }));
    await user.upload(screen.getByLabelText('Arquivo PDF'), new File(['%PDF'], 'scan.pdf', { type: 'application/pdf' }));
    await user.click(submitBtn());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/OCR/);
    expect(within(alert).queryByRole('button', { name: /tentar novamente/i })).toBeNull();
    expect(within(alert).getByRole('button', { name: /editar conteúdo/i })).toBeInTheDocument();
  });

  it('CTU07 e CTU08: indicador de carregamento e nenhum envio duplicado', async () => {
    const d = deferred();
    const { api, user } = setup({ generateFromText: vi.fn(() => d.promise) });
    await user.click(textarea());
    await user.paste(LONG_TEXT);
    const btn = submitBtn();
    await user.click(btn);
    expect(screen.getByRole('status')).toHaveTextContent(/preparando o material/);
    expect(btn).toBeDisabled();
    await user.click(btn).catch(() => {});
    btn.form.requestSubmit(); // tenta forçar envio mesmo com botão desabilitado
    expect(api.generateFromText).toHaveBeenCalledTimes(1);
    await act(async () => d.resolve(RESULT));
    expect(await screen.findByRole('tab', { name: /quiz/i })).toBeInTheDocument();
  });

  it('CTU09: resumo, flashcards e quiz em abas separadas', async () => {
    const { user } = setup();
    await generate(user);
    expect(screen.getByRole('heading', { name: 'Resumo' })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /flashcards/i }));
    expect(screen.getByRole('heading', { name: 'Flashcards' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Resumo' })).toBeNull();
    await user.click(screen.getByRole('tab', { name: /quiz/i }));
    expect(screen.getByRole('heading', { name: 'Quiz' })).toBeInTheDocument();
    expect(screen.getAllByRole('group')).toHaveLength(3);
  });
});

describe('Quiz interativo (RF09)', () => {
  async function openQuiz() {
    const ctx = setup();
    await generate(ctx.user);
    await ctx.user.click(screen.getByRole('tab', { name: /quiz/i }));
    return ctx;
  }
  const q = (i) => screen.getAllByRole('group')[i];

  it('CTU11: resposta correta indica acerto e atualiza pontuação', async () => {
    const { user } = await openQuiz();
    await user.click(within(q(0)).getByRole('button', { name: /Cloroplasto/ }));
    expect(within(q(0)).getByText('Você acertou!')).toBeInTheDocument();
    expect(screen.getByText('Acertos: 1 de 1 respondidas')).toBeInTheDocument();
  });

  it('CTU12: resposta incorreta mostra a correta e não pontua', async () => {
    // (alternativas terminadas em ponto não geram ".." na mensagem)
    const { user } = await openQuiz();
    await user.click(within(q(0)).getByRole('button', { name: /Mitocôndria/ }));
    expect(within(q(0)).getByText(/Resposta incorreta\. A correta é B\) Cloroplasto/)).toBeInTheDocument();
    expect(screen.getByText('Acertos: 0 de 1 respondidas')).toBeInTheDocument();
    // não dá para mudar a resposta depois
    expect(within(q(0)).getByRole('button', { name: /Cloroplasto/ })).toBeDisabled();
  });

  it('CTU13: pontuação final com mistura de acertos e erros', async () => {
    const { user } = await openQuiz();
    await user.click(within(q(0)).getByRole('button', { name: /Cloroplasto/ }));
    await user.click(within(q(1)).getByRole('button', { name: /Hélio/ }));
    await user.click(within(q(2)).getByRole('button', { name: /Calvin/ }));
    expect(screen.getByText('2 de 3')).toBeInTheDocument();
    expect(screen.getByText('Pontuação final: 67% de acertos.')).toBeInTheDocument();
  });

  it('CTU14: 100% e depois 0% de acertos (refazer quiz)', async () => {
    const { user } = await openQuiz();
    for (const [i, name] of [[0, /Cloroplasto/], [1, /Oxigênio/], [2, /Calvin/]]) await user.click(within(q(i)).getByRole('button', { name }));
    expect(screen.getByText('Pontuação final: 100% de acertos.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Refazer quiz' }));
    for (const [i, name] of [[0, /Núcleo/], [1, /Neônio/], [2, /Krebs/]]) await user.click(within(q(i)).getByRole('button', { name }));
    expect(screen.getByText('0 de 3')).toBeInTheDocument();
    expect(screen.getByText('Pontuação final: 0% de acertos.')).toBeInTheDocument();
  });
});

describe('Flashcards (RF14)', () => {
  it('CTU15: avançar, voltar, virar e limites', async () => {
    const { user } = setup();
    await generate(user);
    await user.click(screen.getByRole('tab', { name: /flashcards/i }));
    const prev = screen.getByRole('button', { name: /Anterior/ });
    const next = screen.getByRole('button', { name: /Próximo/ });
    expect(prev).toBeDisabled();
    expect(screen.getByText('Onde ocorre?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Clique para ver a resposta/ }));
    expect(screen.getByText('Nos cloroplastos.')).toBeInTheDocument();
    await user.click(next);
    expect(screen.getByText('Qual pigmento?')).toBeInTheDocument(); // volta para o lado da pergunta
    await user.keyboard('{ArrowRight}');
    expect(screen.getByText('Cartão 3 de 3')).toBeInTheDocument();
    expect(next).toBeDisabled();
    await user.click(prev);
    expect(screen.getByText('Cartão 2 de 3')).toBeInTheDocument();
  });
});

describe('Erros e recuperação (RF11, RF15)', () => {
  it('CTU16: falha da IA mostra mensagem clara sobre o plano gratuito e permite tentar de novo', async () => {
    const api = {
      generateFromText: vi
        .fn()
        .mockRejectedValueOnce(new ApiError('O serviço de IA do Google não respondeu agora. O EstudaIA usa o plano gratuito da API do Google Gemini...', 'IA_INDISPONIVEL', 'req-123456789'))
        .mockResolvedValueOnce(RESULT),
    };
    const { user } = setup(api);
    await user.click(textarea());
    await user.paste(LONG_TEXT);
    await user.click(submitBtn());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/plano gratuito/);
    expect(alert).toHaveTextContent('Código para suporte: req-1234');
    await user.click(within(alert).getByRole('button', { name: /tentar novamente/i }));
    expect(await screen.findByRole('tab', { name: /resumo/i })).toBeInTheDocument();
    expect(api.generateFromText).toHaveBeenCalledTimes(2);
  });

  it('CTU17: a interface mostra só a mensagem amigável recebida', async () => {
    const { user } = setup({ generateFromText: vi.fn(async () => { throw new ApiError('Ocorreu um erro inesperado ao processar seu conteúdo. Tente novamente.', 'ERRO_INTERNO'); }) });
    await user.click(textarea());
    await user.paste(LONG_TEXT);
    await user.click(submitBtn());
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).not.toMatch(/stack|Error:|AIza|googleapis|\.js/);
  });

  it('CTU18: limite de requisições informado com tempo de espera', async () => {
    const { user } = setup({ generateFromText: vi.fn(async () => { throw new ApiError('Você atingiu o limite de gerações. Aguarde cerca de 10 minuto(s) e tente novamente.', 'LIMITE_REQUISICOES'); }) });
    await user.click(textarea());
    await user.paste(LONG_TEXT);
    await user.click(submitBtn());
    expect(await screen.findByRole('alert')).toHaveTextContent(/Aguarde cerca de 10 minuto/);
  });

  it('CTU19: novo processamento sem recarregar limpa o estado', async () => {
    const { user, api } = setup();
    await generate(user);
    await user.click(screen.getByRole('button', { name: 'Novo estudo' }));
    expect(textarea()).toHaveValue('');
    await user.click(textarea());
    await user.paste(LONG_TEXT + ' outro');
    await user.click(submitBtn());
    await screen.findByRole('tab', { name: /resumo/i });
    expect(api.generateFromText).toHaveBeenCalledTimes(2);
  });

  it('CTU20: após erro, corrigir a entrada e reenviar (texto preservado)', async () => {
    const api = { generateFromText: vi.fn().mockRejectedValueOnce(new ApiError('O texto passa do limite', 'TEXTO_LONGO')).mockResolvedValueOnce(RESULT) };
    const { user } = setup(api);
    await user.click(textarea());
    await user.paste(LONG_TEXT);
    await user.click(submitBtn());
    await user.click(await screen.findByRole('button', { name: /editar conteúdo/i }));
    expect(textarea()).toHaveValue(LONG_TEXT);
    await user.click(submitBtn());
    expect(await screen.findByRole('tab', { name: /resumo/i })).toBeInTheDocument();
  });
});

describe('Extras', () => {
  it('CTU21: copiar resumo com feedback visual', async () => {
    const { user } = setup();
    await generate(user);
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    await user.click(screen.getByRole('button', { name: 'Copiar resumo' }));
    expect(writeText).toHaveBeenCalledWith(RESULT.resumo);
    expect(screen.getByRole('button', { name: 'Copiado!' })).toBeInTheDocument();
  });

  it('CTU22: exportar markdown dispara download', async () => {
    const { user } = setup();
    await generate(user);
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await user.click(screen.getByRole('button', { name: 'Exportar .md' }));
    expect(URL.createObjectURL).toHaveBeenCalled();
    const blob = URL.createObjectURL.mock.calls[0][0];
    expect(await blob.text()).toContain('## Gabarito');
    expect(click).toHaveBeenCalled();
  });

  it('CTU27: aviso de conteúdo gerado por IA na tela de resultados', async () => {
    const { user } = setup();
    await generate(user);
    expect(screen.getByText(/Conteúdo gerado por IA.*confira com o material original/i)).toBeInTheDocument();
  });

  it('CTU28: acentos, emojis e símbolos são enviados sem corrupção', async () => {
    const { user, api } = setup();
    const special = LONG_TEXT + ' Ação, coração, π ≈ 3,14, ∑x², H₂O, 🧪🌱.';
    await user.click(textarea());
    await user.paste(special);
    await user.click(submitBtn());
    await screen.findByRole('tab', { name: /resumo/i });
    expect(api.generateFromText).toHaveBeenCalledWith(special, 'ia');
  });

  it('RF19: texto de exemplo preenche o campo', async () => {
    const { user } = setup();
    await user.selectOptions(screen.getByLabelText('Usar um texto de exemplo'), 'fotossintese');
    expect(textarea().value).toMatch(/cloroplastos/);
  });
});
