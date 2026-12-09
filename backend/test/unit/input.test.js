import { describe, it, expect } from 'vitest';
import { sanitizeText, validateText } from '../../src/validation/input.js';
import { LIMITS } from '../../src/config.js';

const ok = 'a'.repeat(LIMITS.MIN_CHARS);

describe('sanitizeText (RNF03)', () => {
  it('remove caracteres de controle e de largura zero, preservando quebras de linha', () => {
    expect(sanitizeText('a\u0000b\u0007c​d\nlinha')).toBe('abcd\nlinha');
  });
  it('remove marcação HTML e blocos de script', () => {
    expect(sanitizeText('<script>alert(1)</script>Texto <b>forte</b> <img src=x onerror=alert(1)>fim')).toBe('Texto forte fim');
    expect(sanitizeText('<p class="x">Olá</p><br/>mundo')).toBe('Olá mundo');
  });
  it('preserva desigualdades e setas matemáticas (defeito encontrado na avaliação)', () => {
    const t = 'Se a > 0 a concavidade é para cima; se a < 0, para baixo. x<y e y>z. <-> e 3 < 5 > 2';
    expect(sanitizeText(t)).toBe(t);
  });
  it('normaliza espaços e linhas em branco excessivas', () => {
    expect(sanitizeText('  a   b \n\n\n\n c  ')).toBe('a b\n\nc');
  });
  it('normaliza Unicode para NFC (acentos decompostos)', () => {
    expect(sanitizeText('coração')).toBe('coração');
  });
  it('preserva acentos, emojis e símbolos matemáticos', () => {
    expect(sanitizeText('Ação ≥ 2πr 🧪')).toBe('Ação ≥ 2πr 🧪');
  });
});

describe('validateText (RF03, RNF07)', () => {
  it.each([undefined, null, '', '    ', '\n\t'])('rejeita conteúdo vazio: %j', (v) => {
    expect(() => validateText(v)).toThrow(expect.objectContaining({ code: 'TEXTO_VAZIO', status: 400 }));
  });
  it('rejeita tipo errado', () => {
    expect(() => validateText(123)).toThrow(expect.objectContaining({ code: 'TIPO_INVALIDO' }));
    expect(() => validateText({ a: 1 })).toThrow(expect.objectContaining({ code: 'TIPO_INVALIDO' }));
  });
  it('rejeita texto curto demais', () => {
    expect(() => validateText('a'.repeat(LIMITS.MIN_CHARS - 1))).toThrow(expect.objectContaining({ code: 'TEXTO_CURTO' }));
  });
  it('aceita exatamente o mínimo e o máximo', () => {
    expect(validateText(ok)).toBe(ok);
    expect(validateText('b'.repeat(LIMITS.MAX_CHARS))).toHaveLength(LIMITS.MAX_CHARS);
  });
  it('rejeita acima do limite com 413', () => {
    expect(() => validateText('b'.repeat(LIMITS.MAX_CHARS + 1))).toThrow(expect.objectContaining({ code: 'TEXTO_LONGO', status: 413 }));
    expect(() => validateText('b'.repeat(LIMITS.MAX_CHARS * 3))).toThrow(expect.objectContaining({ code: 'TEXTO_LONGO' }));
  });
  it('conta o tamanho depois de sanitizar (espaços extras não estouram o limite)', () => {
    const padded = 'c'.repeat(LIMITS.MAX_CHARS) + ' '.repeat(500);
    expect(validateText(padded)).toHaveLength(LIMITS.MAX_CHARS);
  });
});
