'use server';

import { normalizarRegras } from '@/lib/embarcacao-regras';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase';
import { janelaValida, type JanelaReservaMeses } from '@/lib/disponibilidade';
import { hojeISO } from '@/lib/datas';
import { ajustesDeBanco, type RegraFormulario, type TipoRegraRecorrente } from '@/lib/precos-calendario';
import { localizacaoParaCopia, SELECT_LOCALIZACAO_COPIA, type LocalizacaoCopia } from '@/lib/copia-cadastro';
import { checkRoleInDb } from '@/lib/roles';
import { duracaoParaHoras, duracaoTexto, type DuracaoUnidade } from '@/lib/duracao';
import type { PrecoRegraTipo } from '@/types/supabase';
import { normalizarTituloImagem } from '@/lib/galeria';
import { horarioSaidaValido } from '@/lib/cancelamento/regras';
import { validarPoliticaRoteiro, type EscolhaPolitica } from '@/lib/cancelamento/server';
import { ehUrlDoStorage, ehUuid, prepararImagensNovas, type ImagemNovaPayload } from '@/lib/upload-imagem-server';
import { verificarEdicaoSensivel } from '@/lib/publicacao/server';

/** Dono do roteiro ou admin (o admin edita qualquer roteiro pelo administrator). */
async function podeGerenciarRoteiro(roteiroId: string, userId: string): Promise<{ isAdmin: boolean } | null> {
  const isAdmin = await checkRoleInDb(userId, ['admin']);
  let query = supabaseAdmin.from('roteiro').select('id').eq('id', roteiroId);
  if (!isAdmin) query = query.eq('owner_id', userId);
  const { data } = await query.maybeSingle();
  return data ? { isAdmin } : null;
}

// ─── Tipos ───────────────────────────────────────────────────────────────────

export type CriarRoteiroPayload = {
  /** Id gerado no formulário: as fotos sobem para o storage antes de o registro existir. */
  id: string;
  /** Fotos já enviadas ao storage (mínimo 1). */
  imagens: ImagemNovaPayload[];
  embarcacao_id: string;
  nome: string;
  descricao: string;
  /** Cortesias oferecidas pelo passeio (tags); o servidor normaliza. */
  cortesias: string[];
  /** Duração: número digitado + unidade — vira `duracao_horas` (busca) e `duracao` (rótulo). */
  duracao_valor: string;
  duracao_unidade: DuracaoUnidade;
  quantidade_pessoas: string;
  origem: string;
  destino: string;
  municipio_id: string;
  preco_base: string;
  /** Modelo "Por Diária": passeio de vários dias, cobrado por diária. */
  preco_diaria_ativo: boolean;
  preco_diaria_valor: string;
  preco_diaria_minimo: string;
  latitude: string;
  longitude: string;
  cep: string;
  bairro: string;
  logradouro: string;
  logradouro_numero: string;
  complemento: string;
  /** Dias da semana em que o roteiro opera (0=Dom..6=Sáb). Vazio = todos os dias. */
  disponibilidade_dias_semana: number[];
  /** Até quantos meses à frente o cliente pode reservar (3, 6, 9 ou 12). */
  janela_reserva_meses: number;
  /** Horário de saída no formato HH:MM (24h). Obrigatório: os prazos de cancelamento contam dele (D13). */
  horario_saida: string;
  /**
   * Política de cancelamento própria do passeio (SPEC §125): null = usa a da embarcação;
   * ausente = não mexe (sem políticas cadastradas).
   */
  politica?: EscolhaPolitica | null;
};

export type CriarRegraRoteiroPayload = {
  roteiroId: string;
  nome: string;
  valor: number;
  tipo: PrecoRegraTipo;
  prioridade: number;
  diasSemana?: number[];
  periodoMesInicio?: number;
  periodoDiaInicio?: number;
  periodoMesFim?: number;
  periodoDiaFim?: number;
  dataInicio?: string;
  dataFim?: string;
};

export type CriarRoteiroResult =
  | { ok: true; roteiroId: string; ownerId: string }
  | { ok: false; error: string };

export type SalvarImagemRoteiroPayload = {
  roteiroId: string;
  urlImagem: string;
  titulo?: string;
  principal: boolean;
  /** Posição na galeria (0 = primeira). */
  ordem?: number;
};

// ─── Action: criar roteiro ────────────────────────────────────────────────────

export async function criarRoteiro(
  payload: CriarRoteiroPayload,
): Promise<CriarRoteiroResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Não autenticado.' };

  if (!payload.nome.trim())    return { ok: false, error: 'O nome do roteiro é obrigatório.' };
  if (!payload.descricao.trim()) return { ok: false, error: 'A descrição do roteiro é obrigatória.' };
  if (payload.preco_diaria_ativo && !payload.preco_diaria_valor) {
    return { ok: false, error: 'Informe o valor da diária no modelo "Por Diária".' };
  }
  const horarioSaida = horarioSaidaValido(payload.horario_saida);
  if (!horarioSaida) return { ok: false, error: 'Informe o horário de saída do passeio — os prazos de cancelamento contam a partir dele.' };

  if (!ehUuid(payload.id)) return { ok: false, error: 'Cadastro inválido. Recarregue a página e tente novamente.' };
  const imagens = prepararImagensNovas(payload.imagens);
  if (!imagens.ok) return { ok: false, error: imagens.error };

  const autorizado = await checkRoleInDb(user.id, ['gestor', 'admin']);
  if (!autorizado) return { ok: false, error: 'Acesso não autorizado.' };

  // Política de cancelamento própria (opcional): validada contra a embarcação escolhida.
  let politicaValores = {};
  if (payload.politica !== undefined) {
    const v = await validarPoliticaRoteiro(payload.embarcacao_id || null, payload.politica);
    if (!v.ok) return { ok: false, error: v.error };
    politicaValores = v.valores;
  }

  // O rótulo exibido é derivado do par (valor, unidade) — nunca digitado à mão,
  // para que texto e número nunca divirjam.
  const duracaoHoras = duracaoParaHoras(payload.duracao_valor, payload.duracao_unidade);

  const { data, error } = await supabaseAdmin
    .from('roteiro')
    .insert({
      id:                 payload.id,
      owner_id:           user.id,
      embarcacao_id:      payload.embarcacao_id || null,
      nome:               payload.nome.trim(),
      descricao:          payload.descricao.trim(),
      cortesias:          normalizarRegras(payload.cortesias),
      preco_base:         payload.preco_base ? parseFloat(payload.preco_base) : null,
      preco_diaria_ativo: payload.preco_diaria_ativo,
      preco_diaria_valor: payload.preco_diaria_ativo && payload.preco_diaria_valor
        ? parseFloat(payload.preco_diaria_valor) : null,
      preco_diaria_minimo: Math.max(1, parseInt(payload.preco_diaria_minimo, 10) || 1),
      duracao:            duracaoTexto(duracaoHoras),
      duracao_horas:      duracaoHoras,
      quantidade_pessoas: payload.quantidade_pessoas ? parseInt(payload.quantidade_pessoas, 10) : null,
      origem:             payload.origem.trim() || null,
      destino:            payload.destino.trim() || null,
      municipio_id:       payload.municipio_id ? parseInt(payload.municipio_id, 10) : null,
      latitude:           payload.latitude  ? parseFloat(payload.latitude)  : null,
      longitude:          payload.longitude ? parseFloat(payload.longitude) : null,
      cep:                payload.cep.replace(/\D/g, '') || null,
      bairro:             payload.bairro.trim() || null,
      logradouro:         payload.logradouro.trim() || null,
      logradouro_numero:  payload.logradouro_numero.trim() || null,
      complemento:        payload.complemento.trim() || null,
      disponibilidade_dias_semana:
        payload.disponibilidade_dias_semana.length > 0 ? payload.disponibilidade_dias_semana : null,
      janela_reserva_meses: janelaValida(payload.janela_reserva_meses),
      horario_saida:      horarioSaida,
      ...politicaValores,
    })
    .select('id')
    .single();

  if (error || !data) {
    if (error?.code === '23505') return { ok: false, error: 'Este roteiro já foi cadastrado. Confira a lista de roteiros.' };
    return { ok: false, error: error?.message ?? 'Erro ao salvar roteiro.' };
  }

  // Sem as fotos o cadastro não vale: desfaz o roteiro se o registro delas falhar.
  const { error: imgErr } = await supabaseAdmin
    .from('roteiro_imagens')
    .insert(imagens.linhas.map(l => ({ ...l, roteiro_id: data.id })));
  if (imgErr) {
    await supabaseAdmin.from('roteiro').delete().eq('id', data.id);
    return { ok: false, error: `Não foi possível registrar as fotos (${imgErr.message}). Nada foi salvo — tente novamente.` };
  }

  return { ok: true, roteiroId: data.id, ownerId: user.id };
}

// ─── Action: salvar imagem de roteiro após upload no R2 ──────────────────────

export async function salvarImagemRoteiro(
  payload: SalvarImagemRoteiroPayload,
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Não autenticado.' };

  // Admin pode gerenciar imagens de qualquer roteiro; gestor apenas os próprios.
  const isAdmin = await checkRoleInDb(user.id, ['admin']);

  let query = supabaseAdmin
    .from('roteiro')
    .select('id')
    .eq('id', payload.roteiroId);
  if (!isAdmin) query = query.eq('owner_id', user.id);

  const { data: roteiro } = await query.single();
  if (!roteiro) return { ok: false, error: 'Roteiro não encontrado ou sem permissão.' };
  if (!ehUrlDoStorage(payload.urlImagem)) return { ok: false, error: 'A foto não foi enviada corretamente. Envie-a novamente.' };

  if (payload.principal) {
    await supabaseAdmin
      .from('roteiro_imagens')
      .update({ principal: false })
      .eq('roteiro_id', payload.roteiroId);
  }

  const { error } = await supabaseAdmin.from('roteiro_imagens').insert({
    roteiro_id: payload.roteiroId,
    url_imagem: payload.urlImagem,
    titulo:     normalizarTituloImagem(payload.titulo),
    principal:  payload.principal,
    ordem:      Math.max(0, Math.trunc(payload.ordem ?? 0)),
  });

  if (error) return { ok: false, error: error.message };
  // Foto nova em roteiro Ativo é edição sensível (pipeline de aprovação).
  await verificarEdicaoSensivel('roteiro', payload.roteiroId, user.id, isAdmin ? 'admin' : 'gestor');
  return { ok: true };
}

// ─── Action: criar regra de preço vinculada a um roteiro ─────────────────────

export async function criarRegraRoteiro(
  payload: CriarRegraRoteiroPayload,
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Não autenticado.' };
  if (!(await podeGerenciarRoteiro(payload.roteiroId, user.id))) {
    return { ok: false, error: 'Roteiro não encontrado ou sem permissão.' };
  }

  const { error } = await supabaseAdmin.from('roteiro_preco_regra').insert({
    roteiro_id:         payload.roteiroId,
    nome:               payload.nome,
    valor:              payload.valor,
    tipo:               payload.tipo,
    prioridade:         payload.prioridade,
    ativo:              true,
    dias_semana:        payload.diasSemana        ?? null,
    periodo_mes_inicio: payload.periodoMesInicio  ?? null,
    periodo_dia_inicio: payload.periodoDiaInicio  ?? null,
    periodo_mes_fim:    payload.periodoMesFim     ?? null,
    periodo_dia_fim:    payload.periodoDiaFim     ?? null,
    data_inicio:        payload.dataInicio        ?? null,
    data_fim:           payload.dataFim           ?? null,
  });

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

// ─── Action: salvar itens do catálogo vinculados ao roteiro ──────────────────

export type ItemCatalogoRoteiro = {
  catalogoId: string;
  valorCustomizado: number | null;
};

export async function salvarCatalogoRoteiro(
  roteiroId: string,
  itens: ItemCatalogoRoteiro[],
): Promise<{ ok: boolean; error?: string }> {
  if (itens.length === 0) return { ok: true };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Não autenticado.' };
  if (!(await podeGerenciarRoteiro(roteiroId, user.id))) {
    return { ok: false, error: 'Roteiro não encontrado ou sem permissão.' };
  }

  const rows = itens.map(i => ({
    roteiro_id:        roteiroId,
    catalogo_id:       i.catalogoId,
    valor_customizado: i.valorCustomizado,
  }));

  const { error } = await supabaseAdmin.from('roteiro_catalogo').insert(rows);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

// ─── Action: salvar paradas do itinerário (pontos entre origem e destino) ────

export async function salvarParadasRoteiro(
  roteiroId: string,
  paradas: string[],
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Não autenticado.' };
  const acesso = await podeGerenciarRoteiro(roteiroId, user.id);
  if (!acesso) return { ok: false, error: 'Roteiro não encontrado ou sem permissão.' };

  // Substitui o conjunto de paradas pelo informado, preservando a ordem.
  await supabaseAdmin
    .from('roteiro_parada')
    .delete()
    .eq('roteiro_id', roteiroId);

  const nomes = paradas.map(p => p.trim()).filter(Boolean);
  if (nomes.length > 0) {
    const rows = nomes.map((nome, i) => ({ roteiro_id: roteiroId, ordem: i, nome }));
    const { error } = await supabaseAdmin.from('roteiro_parada').insert(rows);
    if (error) return { ok: false, error: error.message };
  }

  await verificarEdicaoSensivel('roteiro', roteiroId, user.id, acesso.isAdmin ? 'admin' : 'gestor');
  return { ok: true };
}

// ─── Action: buscar municípios por estado ─────────────────────────────────────

export async function getMunicipiosByEstado(
  estadoId: number,
): Promise<{ id: number; nome: string }[]> {
  const { data } = await supabaseAdmin
    .from('municipios')
    .select('id, nome')
    .eq('estado_id', estadoId)
    .order('nome');

  return data ?? [];
}

// ─────────────────────────────────────────────────────────────────────────────
// Action: dados de outro roteiro do gestor para copiar numa etapa do cadastro
// ─────────────────────────────────────────────────────────────────────────────

export type EtapaRoteiroCopiavel = 'localizacao' | 'preco';

/** Etapa Localização de partida — formato comum a embarcação e roteiro. */
export type DadosCopiaRoteiroLocalizacao = LocalizacaoCopia & { etapa: 'localizacao' };

/**
 * Etapa Preço e disponibilidade — valores no formato do form. Datas
 * específicas e dias abertos/fechados só de hoje em diante (Brasília); os dias
 * com o barco fechado não entram (pertencem à embarcação, não ao roteiro).
 */
export type DadosCopiaRoteiroPreco = {
  etapa: 'preco';
  nome: string;
  preco_base: string;
  preco_diaria_ativo: boolean;
  preco_diaria_valor: string;
  preco_diaria_minimo: string;
  disponibilidade_dias_semana: number[];
  janela_reserva_meses: JanelaReservaMeses;
  /** Regras recorrentes ativas (período anual e dias da semana). */
  regras: RegraFormulario[];
  /** Datas específicas: 'yyyy-mm-dd' → R$. */
  ajustes: Record<string, number>;
  /** Exceções: false = dia fechado; true = dia aberto fora da operação. */
  diasRoteiro: Record<string, boolean>;
};

export type DadosCopiaRoteiro = DadosCopiaRoteiroLocalizacao | DadosCopiaRoteiroPreco;

export async function buscarDadosRoteiroParaCopia(
  roteiroId: string,
  etapa: EtapaRoteiroCopiavel,
): Promise<{ ok: true; dados: DadosCopiaRoteiro } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Não autenticado.' };
  if (!ehUuid(roteiroId)) return { ok: false, error: 'Roteiro inválido.' };

  if (etapa === 'localizacao') {
    const { data: rot } = await supabaseAdmin
      .from('roteiro')
      .select(SELECT_LOCALIZACAO_COPIA)
      .eq('id', roteiroId)
      .eq('owner_id', user.id)
      .single();
    if (!rot) return { ok: false, error: 'Roteiro não encontrado ou sem permissão.' };
    return { ok: true, dados: { etapa: 'localizacao', ...localizacaoParaCopia(rot) } };
  }

  const hoje = hojeISO();
  const [{ data: rot }, { data: regras }, { data: dias }] = await Promise.all([
    supabaseAdmin
      .from('roteiro')
      .select('nome, preco_base, preco_diaria_ativo, preco_diaria_valor, preco_diaria_minimo, disponibilidade_dias_semana, janela_reserva_meses')
      .eq('id', roteiroId)
      .eq('owner_id', user.id)
      .single(),
    supabaseAdmin
      .from('roteiro_preco_regra')
      .select('id, nome, valor, tipo, prioridade, ativo, dias_semana, periodo_mes_inicio, periodo_dia_inicio, periodo_mes_fim, periodo_dia_fim, data_inicio, data_fim')
      .eq('roteiro_id', roteiroId)
      .order('nome'),
    supabaseAdmin
      .from('roteiro_disponibilidade_dia')
      .select('data, disponivel')
      .eq('roteiro_id', roteiroId)
      .gte('data', hoje),
  ]);
  if (!rot) return { ok: false, error: 'Roteiro não encontrado ou sem permissão.' };

  const recorrentes = (regras ?? []).filter(r => r.ativo && (r.tipo === 'dia_semana' || r.tipo === 'periodo_anual'));
  const ajustes = Object.fromEntries(
    Object.entries(ajustesDeBanco(regras ?? [])).filter(([dia]) => dia >= hoje),
  );
  const num = (v: number | null) => (v != null ? String(v) : '');

  return {
    ok: true,
    dados: {
      etapa: 'preco',
      nome: rot.nome,
      preco_base: num(rot.preco_base),
      preco_diaria_ativo: !!rot.preco_diaria_ativo,
      preco_diaria_valor: num(rot.preco_diaria_valor),
      preco_diaria_minimo: String(rot.preco_diaria_minimo || 1),
      disponibilidade_dias_semana: rot.disponibilidade_dias_semana ?? [],
      janela_reserva_meses: janelaValida(rot.janela_reserva_meses),
      regras: recorrentes.map(r => ({
        tipo: r.tipo as TipoRegraRecorrente,
        nome: r.nome,
        valor: String(Number(r.valor)),
        diasSemana: r.dias_semana ?? [],
        periodoMesInicio: r.periodo_mes_inicio ?? 1,
        periodoDiaInicio: r.periodo_dia_inicio ?? 1,
        periodoMesFim: r.periodo_mes_fim ?? 12,
        periodoDiaFim: r.periodo_dia_fim ?? 31,
      })),
      ajustes,
      diasRoteiro: Object.fromEntries((dias ?? []).map(d => [d.data, d.disponivel])),
    },
  };
}
