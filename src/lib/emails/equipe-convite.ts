import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';
import { baseUrl, enviarEmail, esc, montarEmailHtml } from './layout';

/**
 * Convite para o painel da equipe (SPEC §122): o gestor liberou o acesso de um membro com conta
 * vinculada. A pessoa recebe um aviso no sino do site e um e-mail com o link para aceitar em
 * /painel/atendimentos. Disparado depois da resposta (`after()`); falha só é logada.
 */
export async function notificarConviteEquipe(membroId: string): Promise<void> {
  const { data } = await supabaseAdmin
    .from('equipe_membro')
    .select(
      `id, user_id, acesso_painel, acesso_aceito_em,
       gestor:users!equipe_membro_owner_id_fkey ( name ),
       conta:users!equipe_membro_user_id_fkey ( name, email ),
       equipe_membro_embarcacao ( embarcacao ( nome ) )`,
    )
    .eq('id', membroId)
    .maybeSingle();
  const m = data as unknown as {
    id: string;
    user_id: string | null;
    acesso_painel: boolean;
    acesso_aceito_em: string | null;
    gestor: { name: string | null } | null;
    conta: { name: string | null; email: string | null } | null;
    equipe_membro_embarcacao: { embarcacao: { nome: string } | null }[];
  } | null;
  if (!m?.user_id || !m.acesso_painel || m.acesso_aceito_em) return;

  const gestor = m.gestor?.name?.trim() || 'Um gestor';
  const embarcacoes = m.equipe_membro_embarcacao.map((v) => v.embarcacao?.nome).filter((n): n is string => !!n);
  const listaEmb = embarcacoes.length > 0 ? embarcacoes.join(', ') : 'as embarcações dele';
  const titulo = `${gestor} adicionou você à equipe`;

  const { error } = await supabaseAdmin.from('notificacao').insert({
    user_id: m.user_id,
    publico: 'cliente',
    tipo: 'equipe_convite',
    titulo,
    mensagem: `Aceite o convite para ver no painel as reservas de ${listaEmb}.`,
    link: '/painel/atendimentos',
    chave: `equipe_convite:${m.id}:${Date.now()}`,
  });
  if (error) console.error('[equipe] falha ao criar aviso de convite:', error);

  if (!m.conta?.email) return;
  const html = montarEmailHtml({
    nome: m.conta.name ?? '',
    paragrafos: [
      `<strong>${esc(gestor)}</strong> adicionou você à equipe no Boatzy.`,
      `Aceitando o convite, você passa a ver no painel as reservas de <strong>${esc(listaEmb)}</strong> e pode responder às solicitações. Valores e relatórios continuam só com o gestor.`,
    ],
    botao: { texto: 'Ver convite', url: `${baseUrl()}/painel/atendimentos` },
    rodape: 'Você recebeu este e-mail porque um gestor vinculou a sua conta à equipe dele. Se não conhece essa pessoa, é só recusar o convite.',
  });
  await enviarEmail(m.conta.email, titulo, html, `convite equipe ${m.id}`);
}
