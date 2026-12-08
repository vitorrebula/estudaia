import { LIMITS } from '../config.js';
import { Errors } from '../errors.js';

// Remove caracteres de controle (exceto quebra de linha e tab), normaliza Unicode
// e espaços excessivos. É o mesmo pré-processamento usado no dataset de avaliação (RNF03).
export function sanitizeText(raw) {
  return String(raw)
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F​-‍﻿]/g, '')
    .replace(/<[^>]*>/g, ' ') // remove marcação HTML/script colada
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Valida tipo e tamanho (RF03, RNF03, RNF07). Retorna o texto sanitizado.
export function validateText(raw, limits = LIMITS) {
  if (raw === undefined || raw === null) throw Errors.emptyText();
  if (typeof raw !== 'string') throw Errors.invalidType();
  // checa o tamanho bruto antes de sanitizar para não gastar CPU com entradas gigantes
  if (raw.length > limits.MAX_CHARS * 2) throw Errors.tooLong(limits.MAX_CHARS);
  const text = sanitizeText(raw);
  if (text.length === 0) throw Errors.emptyText();
  if (text.length < limits.MIN_CHARS) throw Errors.tooShort(limits.MIN_CHARS);
  if (text.length > limits.MAX_CHARS) throw Errors.tooLong(limits.MAX_CHARS);
  return text;
}
