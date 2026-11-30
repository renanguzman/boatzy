import 'server-only';

import { paraNumeroWhatsapp } from './telefone';

/**
 * Cliente da API externa do RG Contact (white label do ZPRO) — SPEC §110.
 *
 * O número WABA do Boatzy está conectado ao RG Contact; o Boatzy só envia templates aprovados
 * pela Meta (mensagem livre só vale dentro da janela de 24h aberta pelo cliente).
 *
 * Env:
 *   RGCONTACT_API_URL           — URL base com o id da API, ex.:
 *                                 https://api.rgcontact.com/v2/api/external/<apiId>
 *   RGCONTACT_API_BEARER_TOKEN  — token gerado ao criar/renovar a API no RG Contact
 *
 * Endpoints usados:
 *   POST {base}/template      — template sem variáveis
 *   POST {base}/templateBody  — template com `components` (body, header, botões)
 * Corpo: { number, isClosed, validateNumber, templateData: <payload da Cloud API da Meta> }.
 * Resposta de sucesso: { success: true, data: { message, ticketId, info: { id: 'wamid…', message_status: 'accepted' } } }.
 * "accepted" = a Meta aceitou na fila; a entrega é assíncrona e pode falhar depois (ver `consultarMensagemWhatsapp`).
 * Erros conhecidos (400): ERR_INVALID_TEMPLATE_DATA, ERR_INVALID_TEMPLATE_COMPONENTS,
 * ERR_INVALID_TEMPLATE_PARAMETER, ERR_MISSING_NUMBER_OR_BSUID; 401 = token inválido.
 *
 * Sem as env, nada é enviado: devolve { ok: false, error: 'no_provider' } (mesmo padrão do e-mail).
 */

export type ParametroTemplate =
  | { type: 'text'; text: string }
  | { type: 'image'; image: { link: string } };

export type ComponenteTemplate =
  | { type: 'header'; parameters: ParametroTemplate[] }
  | { type: 'body'; parameters: ParametroTemplate[] }
  /** Botão de URL dinâmica e o "copiar código" dos templates de autenticação usam sub_type 'url'. */
  | { type: 'button'; sub_type: 'url' | 'quick_reply'; index: string; parameters: ({ type: 'text'; text: string } | { type: 'payload'; payload: string })[] };

export type EnviarTemplateInput = {
  /** Telefone do destinatário (E.164 ou só dígitos BR) — normalizado aqui. */
  telefone: string;
  /** Nome do template aprovado na Meta. */
  template: string;
  /** Código de idioma da Meta (pt_BR, en_US, es). */
  idioma: string;
  componentes?: ComponenteTemplate[];
  /**
   * Fecha o atendimento no RG Contact depois do envio (padrão true: mensagem automática não deve
   * ocupar a fila dos atendentes; se o destinatário responder, o RG Contact abre um novo atendimento).
   */
  fecharTicket?: boolean;
};

export type EnviarWhatsappResult =
  | { ok: true; ticketId: string | null; messageId: string | null }
  | { ok: false; error: string; status?: number };

export const ERRO_WHATSAPP_SEM_PROVEDOR = 'Provedor de WhatsApp não configurado (RGCONTACT_API_URL / RGCONTACT_API_BEARER_TOKEN)';

const TIMEOUT_MS = 15_000;

export function whatsappConfigurado(): boolean {
  return !!(process.env.RGCONTACT_API_URL && process.env.RGCONTACT_API_BEARER_TOKEN);
}

export async function enviarTemplateWhatsapp(input: EnviarTemplateInput): Promise<EnviarWhatsappResult> {
  const base = process.env.RGCONTACT_API_URL?.replace(/\/+$/, '');
  const token = process.env.RGCONTACT_API_BEARER_TOKEN;
  if (!base || !token) {
    console.warn(`[whatsapp] RG Contact não configurado — template "${input.template}" não enviado (no-op)`);
    return { ok: false, error: 'no_provider' };
  }

  const numero = paraNumeroWhatsapp(input.telefone);
  if (!numero) return { ok: false, error: 'telefone_invalido' };

  const componentes = input.componentes?.filter((c) => c.parameters.length > 0) ?? [];
  const endpoint = componentes.length > 0 ? 'templateBody' : 'template';
  const corpo = {
    number: numero,
    isClosed: input.fecharTicket ?? true,
    // A doc do ZPRO recomenda false no WABA: usa o número exatamente como enviado (sem ajuste do 9º dígito),
    // evitando atendimento duplicado.
    validateNumber: false,
    templateData: {
      messaging_product: 'whatsapp',
      to: numero,
      type: 'template',
      template: {
        name: input.template,
        language: { code: input.idioma },
        ...(componentes.length > 0 ? { components: componentes } : {}),
      },
    },
  };

  try {
    const res = await fetch(`${base}/${endpoint}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    });
    const texto = await res.text().catch(() => '');
    let json: { success?: boolean; data?: { ticketId?: string | number; info?: { id?: string } }; error?: unknown; message?: unknown } | null = null;
    try {
      json = texto ? JSON.parse(texto) : null;
    } catch {
      json = null;
    }

    if (!res.ok || json?.success === false) {
      const detalhe = typeof json?.error === 'string' ? json.error : typeof json?.message === 'string' ? json.message : texto;
      return { ok: false, status: res.status, error: `rgcontact_${res.status}: ${String(detalhe).slice(0, 250)}` };
    }
    const ticketId = json?.data?.ticketId;
    return { ok: true, ticketId: ticketId != null ? String(ticketId) : null, messageId: json?.data?.info?.id ?? null };
  } catch (err) {
    const msg = err instanceof Error ? (err.name === 'TimeoutError' ? 'timeout' : err.message) : 'erro';
    return { ok: false, error: `rgcontact: ${msg}` };
  }
}

/**
 * Situação da mensagem no RG Contact (`GET {base}/getMessageByMessageId?messageId=<wamid>`), atualizada pelos
 * webhooks de status da Meta. `ack` (convenção do ZPRO): -1 falhou · 0 pendente · 1 enviada · 2 entregue · 3 lida.
 */
export async function consultarMensagemWhatsapp(messageId: string): Promise<{ ack: number | null; status: string | null } | null> {
  const base = process.env.RGCONTACT_API_URL?.replace(/\/+$/, '');
  const token = process.env.RGCONTACT_API_BEARER_TOKEN;
  if (!base || !token) return null;
  try {
    const res = await fetch(`${base}/getMessageByMessageId?messageId=${encodeURIComponent(messageId)}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: { ack?: number; status?: string } };
    return { ack: json.data?.ack ?? null, status: json.data?.status ?? null };
  } catch {
    return null;
  }
}
