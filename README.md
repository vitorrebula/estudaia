# EstudaIA

Assistente de estudos com IA: cole um texto ou envie um PDF e receba **resumo**, **flashcards** e um **quiz de múltipla escolha com gabarito**, gerados pelo Google Gemini Flash a partir do seu próprio conteúdo.

Projeto acadêmico — Planejamento de Testes de Software Baseado em IA · PUC Minas · 2026.

**Acesso:** https://estudaia-lilac.vercel.app

## Como usar

1. Abra o link acima (não precisa de cadastro).
2. Na aba **Colar texto**, cole o conteúdo (de 200 a 20.000 caracteres) ou escolha um **texto de exemplo**. Na aba **Enviar PDF**, escolha um PDF com texto selecionável (até 4 MB).
3. Em **Como gerar**, escolha **Com IA (Gemini)** ou **Sem IA (instantâneo)**.
4. Clique em **Gerar material de estudo** (com IA: 5 a 20 s; sem IA: menos de 1 s).
5. Abas: **Resumo** (copiar), **Flashcards** (*Navegar*, *Revisar* com repetição espaçada Errei/Difícil/Acertei, *Editar*) e **Quiz** (*Prática* com correção imediata ou *Modo prova* com cronômetro; no fim, *Refazer só as erradas*).
6. **Exportar .md** baixa tudo; **Novo estudo** recomeça. Os estudos ficam em **Seus estudos recentes** (só neste navegador) e podem ser reabertos sem gastar a cota da IA.

### Funciona mesmo sem IA

Se a cota gratuita do Gemini acabar (20 requisições/dia por modelo), o backend tenta dois modelos reserva e, se todos falharem, entrega o material do **modo sem IA**: um algoritmo próprio (`backend/src/local/generator.js`) que monta um resumo extrativo com as frases mais importantes, flashcards de definição e de lacuna e um quiz com distratores tirados do próprio texto. A interface avisa a origem do material.

Limites: 10 gerações a cada 10 minutos por IP. PDFs digitalizados (imagens) não são suportados. O sistema usa o plano gratuito da API do Google Gemini; em horários de pico a IA pode demorar ou recusar pedidos, e a interface avisa quando isso acontece.

## Arquitetura

```
Navegador ──► Front-end React (Vite, estático) ──► POST /api/gerar | /api/gerar/pdf
                                                    │  Backend Node/Express (função serverless)
                                                    │  validação · sanitização · limite por IP · extração de PDF
                                                    ▼
                                         API Gemini Flash (JSON mode + responseSchema)
                                                    │
                       validação do JSON (zod) ◄────┘  nova tentativa automática se vier fora do formato
```

| Pasta | Conteúdo |
|---|---|
| `frontend/` | SPA React. `src/lib/api.js` é a única camada que fala com o backend. |
| `backend/src/` | `app.js` (rotas, CORS, rate limit, erros), `ai/` (prompt, cliente Gemini, esquema), `pdf/`, `validation/`. |
| `api/index.js` | Entrada da função serverless na Vercel (reaproveita o app Express). |
| `eval/` | Dataset de avaliação do modelo e script `run-eval.mjs`. |
| `scripts/check-secrets.mjs` | Verifica que a chave não está no build nem no repositório. |

A chave do Gemini fica só na variável de ambiente `GEMINI_API_KEY` do servidor.

## Rodar localmente

```bash
npm install
cp backend/.env.example backend/.env   # cole sua chave do Google AI Studio
npm run dev                            # backend em :3001, front em http://localhost:5173
```

## Testes

```bash
npm test                         # unitários + integração (backend, Gemini simulado) e componentes (front-end)
npm run test:coverage -w backend # cobertura dos módulos do backend
npm run test:e2e                 # Playwright: Chromium, Firefox, WebKit, Edge e celular de 360 px
npm run build && npm run check:secrets
node eval/run-local.mjs          # linha de base sem IA no mesmo dataset (sem custo)
npm run eval                     # avaliação do modelo com o Gemini real; retomável, para sozinha na cota diária
```

Os nomes dos testes trazem os IDs do Plano de Testes (CTI01–CTI25, CTU01–CTU28).

## Variáveis de ambiente (backend)

| Variável | Padrão | Descrição |
|---|---|---|
| `GEMINI_API_KEY` | — | Chave da API do Gemini (obrigatória) |
| `GEMINI_MODEL` | `gemini-3.6-flash` | Modelo principal |
| `GEMINI_FALLBACK_MODELS` | `gemini-3.5-flash-lite,gemini-3.1-flash-lite` | Modelos de reserva usados quando o principal esgota a cota diária (20 req/dia por modelo no plano gratuito) |
| `ALLOWED_ORIGINS` | `http://localhost:5173` | Origens aceitas no CORS, separadas por vírgula |
| `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_MS` | `10` / `600000` | Limite de requisições por IP |
| `AI_TIMEOUT_MS` | `45000` | Tempo máximo de espera pela IA |
| `LOCAL_FALLBACK` | `1` | `0` desliga a reserva automática no modo sem IA |
