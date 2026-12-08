// CTI02: garante que a chave do Gemini não aparece no build do front-end nem nos arquivos versionados.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execSync } from 'node:child_process';

const patterns = [/AIza[0-9A-Za-z_-]{20,}/, /GEMINI_API_KEY/, /generativelanguage\.googleapis/, /x-goog-api-key/];
const key = (() => {
  try {
    const m = readFileSync('backend/.env', 'utf8').match(/^GEMINI_API_KEY=(.+)$/m);
    return m?.[1]?.trim() || null;
  } catch { return null; }
})();
if (key) patterns.push(new RegExp(key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));

const walk = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const problems = [];

if (!existsSync('frontend/dist')) { console.error('Rode "npm run build" antes.'); process.exit(2); }
for (const file of walk('frontend/dist')) {
  const text = readFileSync(file, 'utf8');
  for (const re of patterns) if (re.test(text)) problems.push(`${file}: contém ${re}`);
}
// arquivos versionados no git (exceto o próprio script e testes): só a chave real e o padrão AIza importam
const tracked = execSync('git ls-files --cached --others --exclude-standard', { encoding: 'utf8' }).split('\n').filter(Boolean);
for (const file of tracked) {
  if (!existsSync(file) || statSync(file).size > 2_000_000) continue;
  const text = readFileSync(file, 'utf8');
  if (/AIza[0-9A-Za-z_-]{30,}/.test(text) || (key && text.includes(key))) problems.push(`${file}: contém uma chave de API`);
}
if (problems.length) { console.error('FALHOU:\n' + problems.join('\n')); process.exit(1); }
console.log(`OK: nenhuma chave no build do front-end (${walk('frontend/dist').length} arquivos) nem nos ${tracked.length} arquivos do repositório.` + (key ? ' (valor real da chave verificado)' : ''));
