import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';
import { baseUrl, enviarEmail, esc, montarEmailHtml } from './layout';

/**
 * Avisos de política de cancelamento ao gestor (SPEC §125): e-mail + sino do painel (tipo
 * `politica_cancelamento`). Chave única por gestor e evento — repetir não duplica o aviso.
 * Disparados depois da resposta (`after()`); falha só é logada.
 */

type Gestor = { id: string; name: string | null; email: string | null };

async function gestores(ids: string[]): Promise<Gestor[]> {
  const unicos = [...new Set(ids.filter(Boolean))];
  if (unicos.length === 0) return [];
  const { data } = await supabaseAdmin.from('users').select('id, name, email').in('id', unicos);
  return (data ?? []) as Gestor[];
}

async function avisar(g: Gestor, input: {
  chave: string;
  titulo: string;
  mensagem: string;
  link: string;
  paragrafos: string[];
  linhas?: [string, string][];
  botao: string;
}): Promise<void> {
  const { error } = await supabaseAdmin.from('notificacao').insert({
    user_id: g.id,
    publico: 'gestor',
    tipo: 'politica_cancelamento',
    titulo: input.titulo,
    mensagem: input.mensagem,
    link: input.link,
    chave: `gestor:${input.chave}`,
  });
  if (error?.code === '23505') return; // já avisado (e-mail incluído)
  if (error) console.error('[politica-cancelamento] falha ao criar aviso no sino:', error.message);

  if (!g.email) return;
  const html = montarEmailHtml({
    nome: g.name ?? '',
    paragrafos: input.paragrafos,
    blocos: input.linhas?.length ? [{ titulo: 'Política de cancelamento', linhas: input.linhas, destacarUltima: false }] : [],
    botao: { texto: input.botao, url: `${baseUrl()}${input.link}` },
    rodape: 'Você recebeu este e-mail porque é gestor no Boatzy.',
  });
  await enviarEmail(g.email, input.titulo, html, `politica ${input.chave}`);
}

/** Donos de embarcações/passeios que usam a política (como política principal ou de pico). */
export async function donosQueUsamPolitica(politicaId: string): Promise<string[]> {
  const filtro = `politica_cancelamento_id.eq.${politicaId},politica_pico_id.eq.${politicaId}`;
  const [{ data: embs }, { data: rots }] = await Promise.all([
    supabaseAdmin.from('embarcacao').select('owner_id').or(filtro),
    supabaseAdmin.from('roteiro').select('owner_id').or(filtro),
  ]);
  return [...new Set([...(embs ?? []), ...(rots ?? [])].map((r) => r.owner_id as string).filter(Boolean))];
}

/** D9: a política mudou (nova versão) — vale só para reservas novas. */
export async function notificarPoliticaAlterada(input: {
  donos: string[];
  versaoId: string;
  nome: string;
  numero: number;
  regra: string;
}): Promise<void> {
  for (const g of await gestores(input.donos)) {
    await avisar(g, {
      chave: `politica:versao:${input.versaoId}`,
      titulo: `Política "${input.nome}" atualizada`,
      mensagem: 'As regras mudaram e valem para as reservas novas. Reservas já feitas seguem as regras da época.',
      link: '/painel/embarcacoes',
      paragrafos: [
        `A política de cancelamento <strong>${esc(input.nome)}</strong>, usada nas suas embarcações ou passeios, foi atualizada pela equipe Boatzy (versão ${input.numero}).`,
        'As novas regras valem para as <strong>reservas feitas a partir de agora</strong>. As reservas já existentes continuam com as regras aceitas pelo cliente na época.',
      ],
      linhas: [['Política', input.nome], ['Regras', input.regra]],
      botao: 'Ver minhas embarcações',
    });
  }
}

/** D10: a política foi desativada — embarcações e passeios passaram para a substituta. */
export async function notificarPoliticaDesativada(input: {
  donos: string[];
  politicaId: string;
  nome: string;
  substituta: string;
}): Promise<void> {
  for (const g of await gestores(input.donos)) {
    await avisar(g, {
      chave: `politica:desativada:${input.politicaId}`,
      titulo: `Política "${input.nome}" descontinuada`,
      mensagem: `Suas embarcações e passeios com essa política passaram a usar a "${input.substituta}". Você pode escolher outra no cadastro.`,
      link: '/painel/embarcacoes',
      paragrafos: [
        `A política de cancelamento <strong>${esc(input.nome)}</strong> foi descontinuada pela equipe Boatzy.`,
        `As embarcações e passeios que a usavam passaram para a política <strong>${esc(input.substituta)}</strong>. Se preferir, escolha outra na etapa "Cancelamento" do cadastro.`,
        'Reservas já feitas continuam com as regras aceitas pelo cliente na época.',
      ],
      botao: 'Ver minhas embarcações',
    });
  }
}

/** D12: resultado da conferência do comprimento pedida pelo gestor. */
export async function notificarConferenciaComprimento(input: {
  ownerId: string;
  embarcacaoId: string;
  embarcacaoNome: string;
  politicaNome: string;
  aprovada: boolean;
  motivo?: string | null;
  quando: string;
}): Promise<void> {
  const [g] = await gestores([input.ownerId]);
  if (!g) return;
  const link = `/painel/embarcacoes/${input.embarcacaoId}/editar`;
  await avisar(g, input.aprovada ? {
    chave: `politica:conferencia:${input.embarcacaoId}:${input.quando}`,
    titulo: `Política "${input.politicaNome}" liberada`,
    mensagem: `Conferimos o comprimento de ${input.embarcacaoNome}. A política já vale para as reservas novas.`,
    link,
    paragrafos: [
      `Conferimos o comprimento da embarcação <strong>${esc(input.embarcacaoNome)}</strong> e a política de cancelamento <strong>${esc(input.politicaNome)}</strong> foi aplicada.`,
      'Ela vale para as reservas feitas a partir de agora.',
    ],
    botao: 'Ver a embarcação',
  } : {
    chave: `politica:conferencia:${input.embarcacaoId}:${input.quando}`,
    titulo: `Política "${input.politicaNome}" não liberada`,
    mensagem: `Não conseguimos confirmar o comprimento de ${input.embarcacaoNome}.${input.motivo ? ` ${input.motivo}` : ''}`,
    link,
    paragrafos: [
      `Não conseguimos confirmar o comprimento da embarcação <strong>${esc(input.embarcacaoNome)}</strong> para a política <strong>${esc(input.politicaNome)}</strong>.`,
      ...(input.motivo ? [`Motivo: ${esc(input.motivo)}`] : []),
      'A embarcação segue com a política atual. Confira o comprimento no cadastro e peça a política de novo, se for o caso.',
    ],
    botao: 'Ver a embarcação',
  });
}
