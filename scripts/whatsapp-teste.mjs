#!/usr/bin/env node
/**
 * Teste manual do envio de template WhatsApp pelo RG Contact (SPEC §110.6).
 *
 * Uso (lê RGCONTACT_API_URL e RGCONTACT_API_BEARER_TOKEN do .env.local):
 *   node --env-file=.env.local scripts/whatsapp-teste.mjs <numero> [template] [idioma] [param1 param2 ...]
 *
 * Exemplos:
 *   node --env-file=.env.local scripts/whatsapp-teste.mjs 5511999999999 hello_world en_US
 *   node --env-file=.env.local scripts/whatsapp-teste.mjs 5511999999999 boatzy_codigo_verificacao pt_BR --codigo 123456
 *   node --env-file=.env.local scripts/whatsapp-teste.mjs 5511999999999 boatzy_lembrete_cliente_dia pt_BR \
 *     Renan "Passeio Ilha" 09:00 "Marina X" --url 00000000-0000-0000-0000-000000000000
 *
 * --codigo N  → template de autenticação: N vai no body e no botão "copiar código".
 * --url SUF   → sufixo do botão de URL dinâmica (índice 0).
 * --imagem URL → cabeçalho IMAGE (link público da imagem), ex.: o lembrete_passeio_48h:
 *   node --env-file=.env.local scripts/whatsapp-teste.mjs 5511999999999 lembrete_passeio_48h pt_BR Renan \
 *     --imagem https://boatzy.app/images/whatsapp/boatzy-whatsapp-header.jpg
 */

const base = process.env.RGCONTACT_API_URL?.replace(/\/+$/, '');
const token = process.env.RGCONTACT_API_BEARER_TOKEN;
if (!base || !token) {
  console.error('Defina RGCONTACT_API_URL e RGCONTACT_API_BEARER_TOKEN no .env.local');
  process.exit(1);
}

const args = process.argv.slice(2);
const opcao = (nome) => {
  const i = args.indexOf(nome);
  if (i < 0) return null;
  const [, valor] = args.splice(i, 2);
  return valor;
};
const codigo = opcao('--codigo');
const url = opcao('--url');
const imagem = opcao('--imagem');
const [numeroBruto, template = 'hello_world', idioma = 'en_US', ...params] = args;
const numero = (numeroBruto ?? '').replace(/\D/g, '');
if (!numero) {
  console.error('Informe o número com DDI, ex.: 5511999999999');
  process.exit(1);
}

const componentes = [];
if (imagem) componentes.push({ type: 'header', parameters: [{ type: 'image', image: { link: imagem } }] });
if (codigo) {
  componentes.push({ type: 'body', parameters: [{ type: 'text', text: codigo }] });
  componentes.push({ type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: codigo }] });
} else {
  if (params.length) componentes.push({ type: 'body', parameters: params.map((text) => ({ type: 'text', text })) });
  if (url) componentes.push({ type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: url }] });
}

const endpoint = componentes.length ? 'templateBody' : 'template';
const corpo = {
  number: numero,
  isClosed: true,
  validateNumber: false,
  templateData: {
    messaging_product: 'whatsapp',
    to: numero,
    type: 'template',
    template: { name: template, language: { code: idioma }, ...(componentes.length ? { components: componentes } : {}) },
  },
};

console.log(`POST ${base}/${endpoint}`);
console.log(JSON.stringify(corpo, null, 2));
const res = await fetch(`${base}/${endpoint}`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(corpo),
  signal: AbortSignal.timeout(20_000),
});
console.log(`\nHTTP ${res.status}`);
console.log(await res.text());
process.exit(res.ok ? 0 : 1);
