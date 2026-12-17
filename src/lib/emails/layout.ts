import 'server-only';

import { sendEmail, type SendEmailResult } from '@/lib/email';
import { registrarEmail, type RegistroEmail } from '@/lib/comunicacao/registrar';

/**
 * Layout padrão dos e-mails transacionais do Boatzy (cabeçalho navy, saudação,
 * parágrafos, tabelas de rótulo/valor, botão e rodapé) — o mesmo visual do
 * aviso de novas conversas (`src/lib/notificacoes-conversa.ts`).
 */

export function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** URL pública do site (links dos e-mails). */
export function baseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? 'https://boatzy.app').trim().replace(/\/+$/, '');
}

/**
 * Cabeçalho navy com a logo (versão branca, PNG — clientes de e-mail não exibem SVG). Com imagens
 * bloqueadas, o `alt` aparece em branco no lugar, como o cabeçalho de texto de antes.
 */
export function cabecalhoEmailHtml(): string {
  return `<tr><td style="background:#0E2F4F;padding:18px 24px;color:#ffffff;font-size:18px;font-weight:bold;">`
    + `<img src="${esc(baseUrl())}/images/logo_name.png" width="120" height="36" alt="Boatzy" `
    + `style="display:block;border:0;outline:none;height:36px;width:120px;color:#ffffff;font-size:18px;font-weight:bold;"></td></tr>`;
}

export type BlocoEmail = {
  titulo?: string;
  linhas: [string, string][]; // rótulo, valor (texto puro — escapado aqui)
  /** Última linha em destaque (ex.: total). */
  destacarUltima?: boolean;
};

export function montarEmailHtml(input: {
  nome: string;
  paragrafos: string[]; // HTML já escapado por quem chama
  blocos?: BlocoEmail[];
  botao?: { texto: string; url: string };
  /** Texto pequeno logo abaixo do botão (ex.: "Responda em até…"). HTML já escapado. */
  aposBotao?: string;
  /** Parágrafos pequenos logo depois dos blocos (ex.: nota da política de cancelamento). HTML já escapado. */
  aposBlocos?: string[];
  rodape: string;
  /** Saudação em outro idioma (texto puro), ex.: (nome) => `Hi, ${nome}!`. Padrão "Olá, Nome!". */
  saudacao?: (primeiroNome: string) => string;
  /** `lang` do HTML (padrão pt-BR). */
  lang?: string;
  /** Título no lugar da saudação (texto puro) — ex.: e-mails da conta, que podem não ter nome. */
  titulo?: string;
}): string {
  const primeiroNomeTexto = (input.nome ?? '').split(' ')[0] || 'Olá';
  const primeiroNome = esc(primeiroNomeTexto);
  const saudacao = input.titulo
    ? esc(input.titulo)
    : input.saudacao ? esc(input.saudacao(primeiroNomeTexto)) : `Olá, ${primeiroNome}!`;

  const blocos = (input.blocos ?? [])
    .filter((b) => b.linhas.length > 0)
    .map((b) => {
      const linhas = b.linhas
        .map(([rotulo, valor], i) => {
          const destaque = b.destacarUltima && i === b.linhas.length - 1;
          const borda = i === b.linhas.length - 1 ? '' : 'border-bottom:1px solid #eef2f7;';
          // Rótulos curtos numa linha só; longos (ex.: nome de um adicional) podem quebrar.
          const quebra = rotulo.length <= 22 ? 'white-space:nowrap;' : '';
          return `<tr>
        <td style="padding:10px 16px;${borda}${quebra}color:${destaque ? '#0E2F4F' : '#64748b'};font-size:13px;${destaque ? 'font-weight:bold;' : ''}">${esc(rotulo)}</td>
        <td style="padding:10px 16px;${borda}color:#0E2F4F;font-size:${destaque ? '15px' : '13px'};font-weight:bold;text-align:right;">${esc(valor)}</td>
      </tr>`;
        })
        .join('');
      const titulo = b.titulo
        ? `<p style="margin:0 0 8px;color:#94a3b8;font-size:11px;font-weight:bold;letter-spacing:0.06em;text-transform:uppercase;">${esc(b.titulo)}</p>`
        : '';
      return `${titulo}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #eef2f7;border-radius:12px;overflow:hidden;margin-bottom:20px;">${linhas}</table>`;
    })
    .join('');

  const botao = input.botao
    ? `<a href="${esc(input.botao.url)}" style="display:inline-block;background:#0E2F4F;color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px;padding:12px 24px;border-radius:12px;">${esc(input.botao.texto)}</a>`
    : '';
  const aposBotao = input.aposBotao
    ? `<p style="margin:12px 0 0;color:#94a3b8;font-size:12px;line-height:1.5;">${input.aposBotao}</p>`
    : '';

  return `<!doctype html>
<html lang="${esc(input.lang ?? 'pt-BR')}"><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 0;">
    <tr><td align="center">
      <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
        ${cabecalhoEmailHtml()}
        <tr><td style="padding:24px;">
          <h1 style="margin:0 0 8px;color:#0E2F4F;font-size:18px;">${saudacao}</h1>
          ${input.paragrafos.map((p) => `<p style="margin:0 0 16px;color:#475569;font-size:14px;line-height:1.5;">${p}</p>`).join('')}
          ${blocos}
          ${(input.aposBlocos ?? []).map((p) => `<p style="margin:-8px 0 20px;color:#64748b;font-size:12px;line-height:1.5;">${p}</p>`).join('')}
          ${botao}
          ${aposBotao}
        </td></tr>
        <tr><td style="padding:16px 24px;border-top:1px solid #eef2f7;color:#94a3b8;font-size:12px;line-height:1.5;">${esc(input.rodape)}</td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

/**
 * Envia e só loga falhas — e-mail nunca interrompe o fluxo que o disparou. Com `registro`, o envio
 * (ou a falha) entra na linha do tempo de comunicações da reserva (SPEC §96).
 */
export async function enviarEmail(
  to: string | null | undefined,
  subject: string,
  html: string,
  contexto: string,
  registro?: RegistroEmail,
): Promise<SendEmailResult | null> {
  if (!to) return null;
  const r = await sendEmail({ to, subject, html });
  if (!r.ok && r.error !== 'no_provider') console.error(`[emails] ${contexto}:`, r.error);
  if (registro) await registrarEmail(registro, to, subject, r);
  return r;
}
