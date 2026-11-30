#!/usr/bin/env node
/**
 * Teste manual do WhatsApp pelo RG Contact (SPEC §110.6). Lê RGCONTACT_API_URL e
 * RGCONTACT_API_BEARER_TOKEN do .env.local.
 *
 * 1) Template:
 *   node --env-file=.env.local scripts/whatsapp-teste.mjs <numero> [template] [idioma] [param1 param2 ...]
 *     --codigo N    → template de autenticação: N vai no body e no botão "copiar código"
 *     --url SUF     → sufixo do botão de URL dinâmica (índice 0)
 *     --imagem URL  → cabeçalho IMAGE (link público da imagem)
 *   ex.: ... 5511999999999 lembrete_passeio_48h pt_BR Renan --imagem https://boatzy.app/images/whatsapp/boatzy-whatsapp-header.jpg
 *        ... 5511999999999 boatzy_codigo_verificacao pt_BR --codigo 123456
 *        ... 5511999999999 boatzy_lembrete_cliente_dia pt_BR Renan "Passeio Ilha" 09:00 "Marina X" --url <id-reserva>
 *
 * 2) Texto livre (só entrega com a janela de 24h aberta — o número precisa ter mandado mensagem ao Boatzy antes):
 *   node --env-file=.env.local scripts/whatsapp-teste.mjs <numero> --texto "Teste do Boatzy"
 *
 * 3) Situação de uma mensagem enviada (wamid devolvido em data.info.id):
 *   node --env-file=.env.local scripts/whatsapp-teste.mjs --status <wamid>
 *   ack: -1 falhou · 0 pendente · 1 enviada · 2 entregue · 3 lida
 */

const base = process.env.RGCONTACT_API_URL?.replace(/\/+$/, '');
const token = process.env.RGCONTACT_API_BEARER_TOKEN;
if (!base || !token) {
  console.error('Defina RGCONTACT_API_URL e RGCONTACT_API_BEARER_TOKEN no .env.local');
  process.exit(1);
}
const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
const ACK = { '-1': 'FALHOU', 0: 'pendente', 1: 'enviada', 2: 'entregue', 3: 'lida' };

const args = process.argv.slice(2);
const opcao = (nome) => {
  const i = args.indexOf(nome);
  if (i < 0) return null;
  const [, valor] = args.splice(i, 2);
  return valor;
};

async function chamar(metodo, caminho, corpo) {
  if (corpo) console.log(`${metodo} ${base}${caminho}\n${JSON.stringify(corpo, null, 2)}`);
  const res = await fetch(`${base}${caminho}`, {
    method: metodo,
    headers,
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(20_000),
  });
  const texto = await res.text();
  console.log(`\nHTTP ${res.status}\n${texto}`);
  let json = null;
  try { json = JSON.parse(texto); } catch { /* resposta não-JSON */ }
  return { ok: res.ok, json };
}

// ─── 3) status ───
const status = opcao('--status');
if (status) {
  const { ok, json } = await chamar('GET', `/getMessageByMessageId?messageId=${encodeURIComponent(status)}`);
  const ack = json?.data?.ack;
  if (ack !== undefined) console.log(`\n→ ack ${ack}: ${ACK[ack] ?? 'desconhecido'} (contato: ${json?.data?.ticket?.contact?.number ?? '?'})`);
  process.exit(ok ? 0 : 1);
}

const codigo = opcao('--codigo');
const url = opcao('--url');
const imagem = opcao('--imagem');
const texto = opcao('--texto');
const [numeroBruto, template = 'hello_world', idioma = 'en_US', ...params] = args;
const numero = (numeroBruto ?? '').replace(/\D/g, '');
if (!numero) {
  console.error('Informe o número com DDI, ex.: 5511999999999');
  process.exit(1);
}

// ─── 2) texto livre ───
if (texto) {
  const { ok } = await chamar('POST', '', { number: numero, body: texto, isClosed: true, validateNumber: false });
  process.exit(ok ? 0 : 1);
}

// ─── 1) template ───
const componentes = [];
if (imagem) componentes.push({ type: 'header', parameters: [{ type: 'image', image: { link: imagem } }] });
if (codigo) {
  componentes.push({ type: 'body', parameters: [{ type: 'text', text: codigo }] });
  componentes.push({ type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: codigo }] });
} else {
  if (params.length) componentes.push({ type: 'body', parameters: params.map((text) => ({ type: 'text', text })) });
  if (url) componentes.push({ type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: url }] });
}

const { ok, json } = await chamar('POST', componentes.length ? '/templateBody' : '/template', {
  number: numero,
  isClosed: true,
  validateNumber: false,
  templateData: {
    messaging_product: 'whatsapp',
    to: numero,
    type: 'template',
    template: { name: template, language: { code: idioma }, ...(componentes.length ? { components: componentes } : {}) },
  },
});
const wamid = json?.data?.info?.id;
if (wamid) {
  console.log('\n"accepted" só significa que a Meta aceitou na fila. Em ~10 s, confira a entrega:');
  console.log(`  node --env-file=.env.local scripts/whatsapp-teste.mjs --status '${wamid}'`);
}
process.exit(ok ? 0 : 1);
