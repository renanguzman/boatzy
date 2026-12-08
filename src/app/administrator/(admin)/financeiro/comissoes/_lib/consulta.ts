import 'server-only';

import { supabaseAdmin } from '@/lib/supabase';
import { sincronizarComissoesParceiro } from '@/lib/parceiros-config';
import { SITUACOES_EM_ABERTO } from '@/lib/parceiros';
import { hojeISO } from '@/lib/datas';
import type { Database, SituacaoComissao } from '@/types/supabase';

/** Consultas de Financeiro → Parceiros (comissões a pagar a parceiros — SPEC §116). */

export type ComissaoLinha = Database['public']['Views']['comissao_parceiro_situacao']['Row'];
export type PagamentoParceiro = Database['public']['Tables']['parceiro_pagamento']['Row'] & { parceiro_nome: string; itens: number };
type ParceiroPix = Pick<Database['public']['Tables']['parceiro']['Row'], 'id' | 'nome' | 'codigo' | 'pix_tipo_chave' | 'pix_chave' | 'titular_nome' | 'titular_documento'>;

export const ABAS_COMISSOES = ['a_pagar', 'aguardando', 'atencao', 'pagamentos'] as const;
export type AbaComissoes = (typeof ABAS_COMISSOES)[number];

export type FiltrosComissoes = { aba: AbaComissoes; parceiro: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function lerFiltros(sp: Record<string, string | string[] | undefined>): FiltrosComissoes {
  const um = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]) ?? '';
  const aba = ABAS_COMISSOES.find((a) => a === um('aba')) ?? 'a_pagar';
  const parceiro = UUID.test(um('parceiro')) ? um('parceiro') : null;
  return { aba, parceiro };
}

const LIMITE = 3000;
const SITUACOES_ATENCAO: SituacaoComissao[] = ['sem_regra', 'bloqueada', 'retida'];

export type Indicadores = {
  aPagar: { valor: number; comissoes: number; parceiros: number };
  aguardando: { valor: number; comissoes: number };
  atencao: { alertas: number; semRegra: number; bloqueadas: number; retidas: number };
  pagoMes: { valor: number; pagamentos: number };
};

/** Cria as comissões pendentes e devolve todas as linhas ainda relevantes (não pagas/canceladas). */
async function linhasEmAberto(parceiro: string | null): Promise<{ linhas: ComissaoLinha[]; truncado: boolean }> {
  await sincronizarComissoesParceiro();
  let q = supabaseAdmin
    .from('comissao_parceiro_situacao')
    .select('*')
    .in('situacao', [...SITUACOES_EM_ABERTO, ...SITUACOES_ATENCAO])
    .order('liberado_em', { ascending: true, nullsFirst: false })
    .limit(LIMITE + 1);
  if (parceiro) q = q.eq('parceiro_id', parceiro);
  const { data, error } = await q;
  if (error) throw new Error(`falha ao consultar comissões: ${error.message}`);
  const linhas = (data ?? []) as ComissaoLinha[];
  return { linhas: linhas.slice(0, LIMITE), truncado: linhas.length > LIMITE };
}

export async function carregarIndicadores(): Promise<Indicadores> {
  const { linhas } = await linhasEmAberto(null);
  const soma = (l: ComissaoLinha[]) => l.reduce((s, c) => s + Number(c.valor ?? 0), 0);
  const aPagar = linhas.filter((c) => c.situacao === 'a_pagar');
  const aguardando = linhas.filter((c) => c.situacao === 'aguardando_liberacao' || c.situacao === 'aguardando_recebimento');

  const inicioMes = `${hojeISO().slice(0, 7)}-01T00:00:00-03:00`;
  const { data: pagos } = await supabaseAdmin
    .from('parceiro_pagamento').select('valor_total').eq('status', 'pago').gte('pago_em', inicioMes);

  return {
    aPagar: { valor: soma(aPagar), comissoes: aPagar.length, parceiros: new Set(aPagar.map((c) => c.parceiro_id)).size },
    aguardando: { valor: soma(aguardando), comissoes: aguardando.length },
    atencao: {
      alertas: linhas.filter((c) => c.acima_da_comissao && c.situacao !== 'bloqueada').length,
      semRegra: linhas.filter((c) => c.situacao === 'sem_regra').length,
      bloqueadas: linhas.filter((c) => c.situacao === 'bloqueada').length,
      retidas: linhas.filter((c) => c.situacao === 'retida').length,
    },
    pagoMes: { valor: (pagos ?? []).reduce((s, p) => s + Number(p.valor_total), 0), pagamentos: pagos?.length ?? 0 },
  };
}

export type GrupoParceiro = { parceiro: ParceiroPix; comissoes: ComissaoLinha[]; total: number; temPix: boolean };

async function parceirosPorId(ids: string[]): Promise<Map<string, ParceiroPix>> {
  if (!ids.length) return new Map();
  const { data } = await supabaseAdmin
    .from('parceiro').select('id, nome, codigo, pix_tipo_chave, pix_chave, titular_nome, titular_documento').in('id', ids);
  return new Map(((data ?? []) as ParceiroPix[]).map((p) => [p.id, p]));
}

export async function carregarAPagar(parceiro: string | null): Promise<{ grupos: GrupoParceiro[]; truncado: boolean }> {
  const { linhas, truncado } = await linhasEmAberto(parceiro);
  const liberadas = linhas.filter((c) => c.situacao === 'a_pagar');
  const porParceiro = new Map<string, ComissaoLinha[]>();
  for (const c of liberadas) porParceiro.set(c.parceiro_id, [...(porParceiro.get(c.parceiro_id) ?? []), c]);
  const dados = await parceirosPorId([...porParceiro.keys()]);

  const grupos = [...porParceiro.entries()]
    .map(([id, comissoes]) => {
      const p = dados.get(id);
      return {
        parceiro: p ?? { id, nome: comissoes[0].parceiro_nome, codigo: comissoes[0].parceiro_codigo, pix_tipo_chave: null, pix_chave: null, titular_nome: null, titular_documento: null },
        comissoes,
        total: comissoes.reduce((s, c) => s + Number(c.valor ?? 0), 0),
        temPix: !!(p?.pix_chave && p.pix_tipo_chave && p.titular_nome && p.titular_documento),
      };
    })
    .sort((a, b) => a.parceiro.nome.localeCompare(b.parceiro.nome, 'pt-BR'));
  return { grupos, truncado };
}

export async function carregarLista(
  aba: 'aguardando' | 'atencao', parceiro: string | null,
): Promise<{ linhas: ComissaoLinha[]; truncado: boolean }> {
  const { linhas, truncado } = await linhasEmAberto(parceiro);
  const filtradas = aba === 'aguardando'
    ? linhas.filter((c) => c.situacao === 'aguardando_liberacao' || c.situacao === 'aguardando_recebimento')
    : linhas.filter((c) => SITUACOES_ATENCAO.includes(c.situacao) || (c.acima_da_comissao && SITUACOES_EM_ABERTO.includes(c.situacao)));
  return { linhas: filtradas, truncado };
}

export async function carregarPagamentos(parceiro: string | null): Promise<PagamentoParceiro[]> {
  let q = supabaseAdmin.from('parceiro_pagamento').select('*').order('pago_em', { ascending: false }).limit(200);
  if (parceiro) q = q.eq('parceiro_id', parceiro);
  const { data, error } = await q;
  if (error) throw new Error(`falha ao consultar pagamentos: ${error.message}`);
  const lotes = data ?? [];
  const nomes = await parceirosPorId([...new Set(lotes.map((l) => l.parceiro_id))]);
  const { data: itens } = lotes.length
    ? await supabaseAdmin.from('parceiro_pagamento_item').select('pagamento_id').in('pagamento_id', lotes.map((l) => l.id)).eq('cancelado', false)
    : { data: [] };
  const contagem = new Map<string, number>();
  for (const i of itens ?? []) contagem.set(i.pagamento_id, (contagem.get(i.pagamento_id) ?? 0) + 1);
  return lotes.map((l) => ({ ...l, parceiro_nome: nomes.get(l.parceiro_id)?.nome ?? l.destino_snapshot.parceiro_nome, itens: contagem.get(l.id) ?? 0 }));
}

export async function listarParceirosComComissao(): Promise<{ id: string; nome: string }[]> {
  const { data } = await supabaseAdmin.from('comissao_parceiro').select('parceiro_id');
  const ids = [...new Set((data ?? []).map((r) => r.parceiro_id))];
  const mapa = await parceirosPorId(ids);
  return [...mapa.values()].map((p) => ({ id: p.id, nome: p.nome })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** Resumo para o aviso nas telas de repasse/relatórios: quanto já está liberado para os parceiros. */
export async function resumoAviso(): Promise<{ valor: number; comissoes: number; parceiros: number; alertas: number }> {
  const k = await carregarIndicadores();
  return { valor: k.aPagar.valor, comissoes: k.aPagar.comissoes, parceiros: k.aPagar.parceiros, alertas: k.atencao.alertas + k.atencao.semRegra };
}
