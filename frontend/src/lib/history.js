// Histórico local: os estudos ficam só neste navegador (localStorage), nunca no servidor (RNF08).
const KEY = 'estudaia:historico:v1';
export const MAX_ITEMS = 10;

function read(storage) {
  try {
    const data = JSON.parse(storage.getItem(KEY) || '[]');
    return Array.isArray(data) ? data.filter((s) => s && s.id && s.resumo && Array.isArray(s.flashcards) && Array.isArray(s.quiz)) : [];
  } catch {
    return [];
  }
}

function write(storage, items) {
  try {
    storage.setItem(KEY, JSON.stringify(items));
    return true;
  } catch {
    // armazenamento cheio ou bloqueado (modo privativo): tenta guardar menos itens
    try {
      storage.setItem(KEY, JSON.stringify(items.slice(0, 3)));
      return true;
    } catch {
      return false;
    }
  }
}

export function createHistory(storage = globalThis.localStorage) {
  return {
    list: () => read(storage),
    save(study) {
      const items = [study, ...read(storage).filter((s) => s.id !== study.id)].slice(0, MAX_ITEMS);
      return write(storage, items);
    },
    remove(id) {
      write(storage, read(storage).filter((s) => s.id !== id));
    },
    clear() {
      try { storage.removeItem(KEY); } catch { /* ignora */ }
    },
  };
}

export function makeTitle({ kind, texto, file }) {
  if (kind === 'pdf' && file?.name) return file.name.replace(/\.pdf$/i, '');
  const firstLine = (texto || '').trim().split(/\n/)[0].replace(/\s+/g, ' ');
  return firstLine.length > 60 ? firstLine.slice(0, 57).trimEnd() + '…' : firstLine || 'Estudo sem título';
}

export function newId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
